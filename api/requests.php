<?php
// GET  -> students: their own requests only (FR5, FR14); registrar and admin: all requests (FR7).
// POST (multipart) -> a student submits a request with a valid ID or authorization letter (FR2-FR4).
require __DIR__ . '/config.php';

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $user = require_role(['student', 'registrar', 'admin']);
    if ($user['role'] === 'student') {
        $stmt = db()->prepare(REQUEST_SELECT . ' WHERE sp.user_id = ? ORDER BY r.submitted_at DESC, r.request_id DESC');
        $stmt->execute([$user['user_id']]);
    } else {
        $stmt = db()->query(REQUEST_SELECT . ' ORDER BY r.submitted_at DESC, r.request_id DESC');
    }
    respond(['requests' => array_map('request_out', $stmt->fetchAll())]);
}

require_method('POST');
$user = require_role(['student']);
$body = form_body();

// Student details come from the student's own profile, not from the form,
// so a student cannot file a request under someone else's name or number.
$profile = student_profile($user['user_id']);

$docTypeId = filter_var($body['documentTypeId'] ?? null, FILTER_VALIDATE_INT);
$stmt = db()->prepare('SELECT * FROM document_types WHERE document_type_id = ? AND is_active = 1');
$stmt->execute([$docTypeId === false ? 0 : $docTypeId]);
$doc = $stmt->fetch();
if (!$doc) respond(['error' => 'Select an available document type.'], 422);

$copies = filter_var($body['copies'] ?? 1, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 10]]);
if ($copies === false) respond(['error' => 'Copies must be from 1 to 10.'], 422);
$purpose  = str_field($body, 'purpose', 255);
$notes    = str_field($body, 'notes', 1000, false);
$claimant = ($body['claimant'] ?? 'Self') === 'Representative' ? 'Representative' : 'Self';
if (empty($body['privacyConsent'])) respond(['error' => 'Please agree to the privacy notice before submitting.'], 422);

// Valid ID is always required; a representative also needs the letter and their own ID (FR3).
$files = [['validId', 'Valid ID', true]];
if ($claimant === 'Representative') {
    $files[] = ['authLetter', 'Authorization Letter', true];
    $files[] = ['repId', 'Representative ID', true];
}
$stored = [];
foreach ($files as [$field, $type, $req]) {
    $s = store_upload($field, $req);
    if ($s) $stored[] = [$type, $s];
}

$pdo = db();
$pdo->beginTransaction();
try {
    $ts = now();
    $pdo->prepare('INSERT INTO requests (reference_number, student_profile_id, document_type_id, copies, purpose, student_notes, claimant, status, submitted_at, updated_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        ->execute(['TMP-' . bin2hex(random_bytes(6)), $profile['student_profile_id'], $doc['document_type_id'], $copies, $purpose, $notes, $claimant, 'Submitted', $ts, $ts]);
    $requestId = (int) $pdo->lastInsertId();
    $reference = sprintf('RT-%s-%04d', date('Y'), $requestId);
    $pdo->prepare('UPDATE requests SET reference_number = ? WHERE request_id = ?')->execute([$reference, $requestId]);
    foreach ($stored as [$type, [$name, $mime, $orig]]) {
        $pdo->prepare('INSERT INTO attachments (request_id, attachment_type, file_name, file_path, mime_type, uploaded_at) VALUES (?, ?, ?, ?, ?, ?)')
            ->execute([$requestId, $type, $orig, $name, $mime, $ts]);
    }
    $pdo->prepare('INSERT INTO status_history (request_id, status, remarks, changed_by, changed_at) VALUES (?, ?, ?, ?, ?)')
        ->execute([$requestId, 'Submitted', 'Request submitted', $user['user_id'], $ts]);
    notify($user['user_id'], $requestId, "Your request for {$doc['name']} was received. Reference number: $reference.", 'submitted');
    log_activity($user['user_id'], 'Submitted request', $reference);
    $pdo->commit();
} catch (Throwable $e) {
    $pdo->rollBack();
    error_log('RegiTrack submit failed: ' . $e->getMessage());
    respond(['error' => 'The request could not be saved. Please try again.'], 500);
}
respond(['reference' => $reference], 201);

<?php
// GET ?attachment=ID or ?receipt=REF -> decrypts and shows an uploaded file
// to its owner or to Registrar staff only.
require __DIR__ . '/config.php';
require_method('GET');
$user = require_role(['student', 'registrar']);

if (isset($_GET['attachment'])) {
    $s = db()->prepare('SELECT a.file_path AS path, a.mime_type AS mime, a.file_name AS name, sp.user_id AS owner, r.reference_number AS ref
                          FROM attachments a JOIN requests r ON r.request_id = a.request_id
                          JOIN student_profiles sp ON sp.student_profile_id = r.student_profile_id WHERE a.attachment_id = ?');
    $s->execute([(int) $_GET['attachment']]);
} else {
    $s = db()->prepare('SELECT p.receipt_path AS path, p.receipt_mime AS mime, \'receipt\' AS name, sp.user_id AS owner, r.reference_number AS ref
                          FROM payments p JOIN requests r ON r.request_id = p.request_id
                          JOIN student_profiles sp ON sp.student_profile_id = r.student_profile_id WHERE r.reference_number = ?');
    $s->execute([(string) ($_GET['receipt'] ?? '')]);
}
$f = $s->fetch();
if (!$f || !$f['path'] || ($user['role'] === 'student' && (int) $f['owner'] !== $user['user_id'])) {
    respond(['error' => 'File not found.'], 404);
}
$data = read_stored($f['path']);
if ($user['role'] !== 'student') log_activity($user['user_id'], 'Viewed uploaded file', $f['ref']);
header('Content-Type: ' . $f['mime']);
header('Content-Disposition: inline; filename="' . preg_replace('/[^A-Za-z0-9._-]/', '_', $f['name']) . '"');
header("Content-Security-Policy: default-src 'none'; img-src 'self'; style-src 'unsafe-inline'");
echo $data;

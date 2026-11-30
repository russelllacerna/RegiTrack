<?php
// GET  -> a clearance office sees only its own queue (FR18, FR14).
// POST {clearanceId, decision: clear|hold, reason} -> records the office decision.
require __DIR__ . '/config.php';
$user = require_role(['office']);
$office = (string) $user['office'];
if (!in_array($office, OFFICES, true)) respond(['error' => 'This account is not linked to a clearance office.'], 409);

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $s = db()->prepare('SELECT c.*, r.reference_number, r.status AS request_status, u.full_name, sp.student_number, sp.course, dt.name AS document_name,
                               pr.balance, pr.grades_complete
                          FROM clearances c JOIN requests r ON r.request_id = c.request_id
                          JOIN student_profiles sp ON sp.student_profile_id = r.student_profile_id
                          JOIN users u ON u.user_id = sp.user_id JOIN document_types dt ON dt.document_type_id = r.document_type_id
                          LEFT JOIN prissms_records pr ON pr.student_number = sp.student_number
                         WHERE c.office = ? ORDER BY CASE c.status WHEN \'Pending\' THEN 0 WHEN \'On hold\' THEN 1 ELSE 2 END, c.clearance_id DESC');
    $s->execute([$office]);
    respond(['office' => OFFICE_NAMES[$office], 'items' => array_map(fn($c) => [
        'id' => (int) $c['clearance_id'], 'reference' => $c['reference_number'], 'student' => $c['full_name'],
        'studentNumber' => $c['student_number'], 'course' => $c['course'], 'document' => $c['document_name'],
        'status' => $c['status'], 'reason' => $c['reason'] ?? '', 'requestStatus' => $c['request_status'],
        // Only the Accounting Office sees the account balance (data minimization).
        'balance' => $office === 'Accounting' && $c['balance'] !== null ? (float) $c['balance'] : null,
    ], $s->fetchAll())]);
}

require_method('POST');
$b = json_body();
$id = filter_var($b['clearanceId'] ?? null, FILTER_VALIDATE_INT);
$decision = (string) ($b['decision'] ?? '');
$reason = str_field($b, 'reason', 500, false);
$s = db()->prepare('SELECT c.*, r.reference_number FROM clearances c JOIN requests r ON r.request_id = c.request_id WHERE c.clearance_id = ? AND c.office = ?');
$s->execute([$id === false ? 0 : $id, $office]);
$c = $s->fetch();
if (!$c) respond(['error' => 'Clearance item not found.'], 404);
$r = find_request($c['reference_number']);
if ($r['status'] !== 'Clearance') respond(['error' => 'This request is no longer waiting for clearance.'], 409);
if ($decision === 'hold' && $reason === null) respond(['error' => 'Give the reason for the hold; the student will see it.'], 422);
if (!in_array($decision, ['clear', 'hold'], true)) respond(['error' => 'Choose clear or hold.'], 422);

$pdo = db();
$pdo->beginTransaction();
try {
    $new = $decision === 'clear' ? 'Cleared' : 'On hold';
    $pdo->prepare('UPDATE clearances SET status = ?, reason = ?, decided_by = ?, decided_at = ? WHERE clearance_id = ?')
        ->execute([$new, $decision === 'hold' ? $reason : null, $user['user_id'], now(), $c['clearance_id']]);
    $name = OFFICE_NAMES[$office];
    $pdo->prepare('INSERT INTO status_history (request_id, status, remarks, changed_by, changed_at) VALUES (?, ?, ?, ?, ?)')
        ->execute([$r['request_id'], 'Clearance', "$name: $new" . ($decision === 'hold' ? " – $reason" : ''), $user['user_id'], now()]);
    notify((int) $r['student_user_id'], (int) $r['request_id'],
        $decision === 'clear' ? "$name cleared you for {$r['reference_number']}." : "$name placed {$r['reference_number']} on hold: $reason", 'clearance');
    $left = $pdo->prepare("SELECT COUNT(*) FROM clearances WHERE request_id = ? AND status <> 'Cleared'");
    $left->execute([$r['request_id']]);
    if ((int) $left->fetchColumn() === 0) {
        start_processing($r, $user['user_id'], 'All offices cleared the student.');
    }
    log_activity($user['user_id'], "Clearance $decision", $r['reference_number']);
    $pdo->commit();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    error_log('RegiTrack clearance failed: ' . $e->getMessage());
    respond(['error' => 'The decision could not be saved.'], 500);
}
respond(['ok' => true]);

<?php
// GET ?ref= -> full detail of one request: history, files, payment, clearance, record check.
// Students can open only their own requests (FR14).
require __DIR__ . '/config.php';
require_method('GET');
$user = require_role(['student', 'registrar', 'admin']);
$r = find_request(str_field($_GET, 'ref', 20));
if ($user['role'] === 'student' && (int) $r['student_user_id'] !== $user['user_id']) {
    respond(['error' => 'Request not found.'], 404);
}
$id = (int) $r['request_id'];
$q = function (string $sql) use ($id) { $s = db()->prepare($sql); $s->execute([$id]); return $s->fetchAll(); };

$out = ['request' => request_out($r)];
$out['history'] = array_map(fn($h) => ['status' => $h['status'], 'remarks' => $h['remarks'] ?? '', 'by' => $h['full_name'], 'at' => $h['changed_at']],
    $q('SELECT h.*, u.full_name FROM status_history h JOIN users u ON u.user_id = h.changed_by WHERE h.request_id = ? ORDER BY h.history_id'));
$out['files'] = array_map(fn($a) => ['id' => (int) $a['attachment_id'], 'type' => $a['attachment_type'], 'name' => $a['file_name']],
    $q('SELECT * FROM attachments WHERE request_id = ? ORDER BY attachment_id'));
$p = $q('SELECT p.*, u.full_name AS verifier FROM payments p LEFT JOIN users u ON u.user_id = p.verified_by WHERE p.request_id = ?');
$out['payment'] = $p ? [
    'amountDue' => (float) $p[0]['amount_due'], 'amountPaid' => $p[0]['amount_paid'] === null ? null : (float) $p[0]['amount_paid'],
    'method' => $p[0]['method'] ?? '', 'referenceNo' => $p[0]['reference_no'] ?? '', 'datePaid' => $p[0]['date_paid'] ?? '',
    'status' => $p[0]['status'], 'remarks' => $p[0]['remarks'] ?? '', 'hasReceipt' => (bool) $p[0]['receipt_path'],
    'verifiedBy' => $p[0]['verifier'] ?? '', 'verifiedAt' => $p[0]['verified_at'] ?? '',
] : null;
$out['clearances'] = array_map(fn($c) => ['office' => OFFICE_NAMES[$c['office']] ?? $c['office'], 'status' => $c['status'], 'reason' => $c['reason'] ?? '', 'decidedAt' => $c['decided_at'] ?? ''],
    $q('SELECT * FROM clearances WHERE request_id = ? ORDER BY clearance_id'));

if ($user['role'] === 'student') {
    if ($r['status'] === 'Ready for Release' && $r['claim_code']) $out['claimCode'] = $r['claim_code'];
} else {
    // Simulated PRISSMS record check (FR21).
    $s = db()->prepare('SELECT * FROM prissms_records WHERE student_number = ?');
    $s->execute([$r['student_number']]);
    $rec = $s->fetch();
    $out['record'] = $rec ? ['found' => true, 'gradesComplete' => (bool) $rec['grades_complete'], 'balance' => (float) $rec['balance'], 'graduated' => $rec['graduated'] ?? '']
                          : ['found' => false];
}
respond($out);

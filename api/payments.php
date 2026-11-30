<?php
// GET  -> Registrar Staff list of payments (FR17).
// POST {reference, decision: accept|return, remarks} -> accept or return a receipt.
require __DIR__ . '/config.php';
$user = require_role(['registrar']);

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $rows = db()->query('SELECT p.*, r.reference_number, r.status AS request_status, u.full_name, dt.name AS document_name
                           FROM payments p JOIN requests r ON r.request_id = p.request_id
                           JOIN student_profiles sp ON sp.student_profile_id = r.student_profile_id
                           JOIN users u ON u.user_id = sp.user_id JOIN document_types dt ON dt.document_type_id = r.document_type_id
                          ORDER BY CASE p.status WHEN \'For verification\' THEN 0 ELSE 1 END, p.payment_id DESC')->fetchAll();
    respond(['payments' => array_map(fn($p) => [
        'reference' => $p['reference_number'], 'student' => $p['full_name'], 'document' => $p['document_name'],
        'amountDue' => (float) $p['amount_due'], 'amountPaid' => $p['amount_paid'] === null ? null : (float) $p['amount_paid'],
        'method' => $p['method'] ?? '', 'referenceNo' => $p['reference_no'] ?? '', 'datePaid' => $p['date_paid'] ?? '',
        'status' => $p['status'], 'remarks' => $p['remarks'] ?? '', 'hasReceipt' => (bool) $p['receipt_path'],
    ], $rows)]);
}

require_method('POST');
$b = json_body();
$r = find_request(str_field($b, 'reference', 20));
$decision = (string) ($b['decision'] ?? '');
$remarks = str_field($b, 'remarks', 500, false);
if ($r['status'] !== 'Payment Verification') respond(['error' => 'This request has no payment waiting for verification.'], 409);
$ref = $r['reference_number'];

$pdo = db();
$pdo->beginTransaction();
try {
    if ($decision === 'return') {
        if ($remarks === null) respond(['error' => 'Tell the student why the receipt was returned.'], 422);
        $pdo->prepare('UPDATE payments SET status = ?, remarks = ?, verified_by = ?, verified_at = ? WHERE request_id = ?')
            ->execute(['Returned', $remarks, $user['user_id'], now(), $r['request_id']]);
        set_status($r, 'Awaiting Payment', "Payment returned: $remarks", $user['user_id'], [],
            "Your payment for $ref was returned: $remarks Please upload a new receipt.", 'payment');
    } elseif ($decision === 'accept') {
        $pdo->prepare('UPDATE payments SET status = ?, remarks = ?, verified_by = ?, verified_at = ? WHERE request_id = ?')
            ->execute(['Paid', $remarks, $user['user_id'], now(), $r['request_id']]);
        if ((int) $r['requires_clearance'] === 1) {
            foreach (OFFICES as $o) {
                $pdo->prepare('INSERT INTO clearances (request_id, office, status) VALUES (?, ?, ?)')->execute([$r['request_id'], $o, 'Pending']);
            }
            set_status($r, 'Clearance', 'Payment verified. Clearance requested from all offices.', $user['user_id'], [],
                "Your payment for $ref was verified. Your request is now with the clearance offices.", 'payment');
            $offs = db()->prepare("SELECT user_id FROM users WHERE role = 'office' AND account_status = 'Active'");
            $offs->execute();
            foreach ($offs->fetchAll(PDO::FETCH_COLUMN) as $oid) {
                notify((int) $oid, (int) $r['request_id'], "New clearance request: {$r['full_name']} ($ref).", '');
            }
        } else {
            notify((int) $r['student_user_id'], (int) $r['request_id'], "Your payment for $ref was verified.", 'payment');
            start_processing($r, $user['user_id'], 'Payment verified; no clearance needed.');
        }
    } else {
        respond(['error' => 'Choose accept or return.'], 422);
    }
    log_activity($user['user_id'], 'Payment ' . $decision, $ref);
    $pdo->commit();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    error_log('RegiTrack payment verify failed: ' . $e->getMessage());
    respond(['error' => 'The payment decision could not be saved.'], 500);
}
respond(['ok' => true]);

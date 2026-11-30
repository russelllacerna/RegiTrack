<?php
// POST (multipart) {reference, method, amountPaid, referenceNo, datePaid, receipt} -> student uploads proof of payment (FR16).
require __DIR__ . '/config.php';
require_method('POST');
$user = require_role(['student']);
$b = form_body();
$r = find_request(str_field($b, 'reference', 20));
if ((int) $r['student_user_id'] !== $user['user_id']) respond(['error' => 'Request not found.'], 404);
if ($r['status'] !== 'Awaiting Payment') respond(['error' => 'This request is not waiting for payment.'], 409);

$method = (string) ($b['method'] ?? '');
if (!in_array($method, PAY_METHODS, true)) respond(['error' => 'Choose how you paid.'], 422);
$amount = filter_var($b['amountPaid'] ?? null, FILTER_VALIDATE_FLOAT);
if ($amount === false || $amount <= 0 || $amount > 100000) respond(['error' => 'Enter the amount you paid.'], 422);
$refNo = str_field($b, 'referenceNo', 50);
$date = date_field($b, 'datePaid');
if ($date > today()) respond(['error' => 'The payment date cannot be in the future.'], 422);
$dup = db()->prepare('SELECT COUNT(*) FROM payments WHERE reference_no = ? AND request_id <> ?');
$dup->execute([$refNo, $r['request_id']]);
if ((int) $dup->fetchColumn() > 0) respond(['error' => 'This reference number was already used for another request.'], 409);
[$name, $mime] = store_upload('receipt');

$pdo = db();
$pdo->beginTransaction();
try {
    $pdo->prepare('UPDATE payments SET amount_paid = ?, method = ?, reference_no = ?, date_paid = ?, receipt_path = ?, receipt_mime = ?, status = ?, remarks = NULL WHERE request_id = ?')
        ->execute([$amount, $method, $refNo, $date, $name, $mime, 'For verification', $r['request_id']]);
    set_status($r, 'Payment Verification', "Payment receipt uploaded ($method, ref. $refNo).", $user['user_id']);
    log_activity($user['user_id'], 'Uploaded payment receipt', $r['reference_number']);
    $pdo->commit();
} catch (Throwable $e) {
    $pdo->rollBack();
    error_log('RegiTrack payment failed: ' . $e->getMessage());
    respond(['error' => 'The payment could not be saved.'], 500);
}
respond(['ok' => true]);

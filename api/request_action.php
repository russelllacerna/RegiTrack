<?php
// POST {reference, action, ...} -> Registrar Staff process a request (FR8-FR10, FR15, FR19).
// Each action is only allowed from specific statuses, so staff cannot skip a step.
require __DIR__ . '/config.php';
require_method('POST');
$user = require_role(['registrar']);
$b = json_body();
$r = find_request(str_field($b, 'reference', 20));
$action  = str_field($b, 'action', 30);
$remarks = str_field($b, 'remarks', 1000, false);
$uid = $user['user_id'];
$ref = $r['reference_number'];
$doc = $r['document_name'];

$allowed = function (array $from) use ($r) {
    if (!in_array($r['status'], $from, true)) {
        respond(['error' => "This action is not allowed while the request is \"{$r['status']}\"."], 409);
    }
};

$pdo = db();
$pdo->beginTransaction();
try {
    switch ($action) {
        case 'start':          // begin evaluation
            $allowed(['Submitted']);
            set_status($r, 'Verification', $remarks ?? 'Evaluation started', $uid, ['assigned_staff_id' => $uid]);
            break;

        case 'incomplete':     // record a pending requirement (FR8)
            $allowed(['Submitted', 'Verification']);
            if ($remarks === null) respond(['error' => 'Describe the missing requirement for the student.'], 422);
            set_status($r, 'Requirements Incomplete', $remarks, $uid, ['remarks' => $remarks, 'assigned_staff_id' => $uid],
                "A requirement is missing for $ref: $remarks", 'pending');
            break;

        case 'verify':         // requirements complete -> fee assessment (FR15)
            $allowed(['Submitted', 'Verification']);
            $amount = round((float) $r['fee'] * (int) $r['copies'], 2);
            $deadline = add_working_days(today(), 5);
            $pdo->prepare('INSERT INTO payments (request_id, amount_due, status) VALUES (?, ?, ?)')->execute([$r['request_id'], $amount, 'Awaiting payment']);
            set_status($r, 'Awaiting Payment', "Requirements verified. Fee assessed: PHP " . number_format($amount, 2) . '.', $uid,
                ['remarks' => $remarks, 'assigned_staff_id' => $uid],
                "Your request $ref passed verification. Please pay PHP " . number_format($amount, 2) . ' and upload your receipt by ' . date('M j, Y', strtotime($deadline)) . '.', 'payment');
            break;

        case 'reject':
            $allowed(['Submitted', 'Verification', 'Requirements Incomplete', 'Awaiting Payment', 'Payment Verification', 'Clearance', 'Processing', 'Pending Approval']);
            if ($remarks === null) respond(['error' => 'Give the reason for rejecting the request.'], 422);
            set_status($r, 'Rejected', $remarks, $uid, ['remarks' => $remarks], "Your request $ref was rejected: $remarks", 'pending');
            break;

        case 'ok_for_release': // document prepared -> awaits final approval
            $allowed(['Processing']);
            set_status($r, 'Pending Approval', $remarks ?? 'Document prepared; OK for release.', $uid);
            break;

        case 'adjust_date':    // computed date may change only with a recorded reason (FR9)
            $allowed(['Processing', 'Pending Approval', 'Ready for Release']);
            $date = date_field($b, 'releaseDate');
            $reason = str_field($b, 'reason', 500);
            if ($date < today()) respond(['error' => 'The release date cannot be in the past.'], 422);
            set_status($r, $r['status'], "Release date changed from {$r['release_date']} to $date. Reason: $reason", $uid,
                ['release_date' => $date, 'release_date_reason' => $reason],
                "The release date of $ref was changed to " . date('M j, Y', strtotime($date)) . ". Reason: $reason", 'release_date');
            break;

        case 'approve':        // final approval by authorized staff only (FR10) -> QR claim stub (FR19)
            if (!$user['can_approve']) respond(['error' => 'Only the University Registrar or an authorized delegate can approve release.'], 403);
            $allowed(['Pending Approval']);
            $code = bin2hex(random_bytes(16));
            set_status($r, 'Ready for Release', $remarks ?? 'Final approval recorded.', $uid,
                ['approved_by' => $uid, 'claim_code' => $code],
                "Your $doc ($ref) is ready for release on or after " . date('M j, Y', strtotime((string) $r['release_date'])) . '. Open RegiTrack to show your QR claim stub and bring your valid ID.', 'ready');
            break;

        case 'release':        // release desk: QR scanned + ID checked + receiving copy signed (FR9, FR19)
            $allowed(['Ready for Release']);
            $code = str_field($b, 'claimCode', 64);
            if (!hash_equals((string) $r['claim_code'], $code)) respond(['error' => 'The QR claim stub does not match this request.'], 422);
            if (empty($b['idChecked']) || empty($b['receivingSigned'])) {
                respond(['error' => 'Confirm the ID check and the signed receiving copy before releasing.'], 422);
            }
            set_status($r, 'Released', $remarks ?? 'Released at the release desk; ID checked and receiving copy signed.', $uid,
                ['claim_code' => null, 'released_at' => now()],
                "Your $doc ($ref) was released on " . date('M j, Y g:i A') . '. Thank you.', 'released');
            break;

        default:
            respond(['error' => 'Unknown action.'], 422);
    }
    log_activity($uid, 'Request action: ' . $action, $ref);
    $pdo->commit();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    error_log('RegiTrack action failed: ' . $e->getMessage());
    respond(['error' => 'The update could not be saved.'], 500);
}
respond(['ok' => true]);

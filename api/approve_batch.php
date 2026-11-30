<?php
// POST {references: [...]} -> final approval of several requests at once (FR10, FR19).
// Each request is checked on its own; one that is not Pending Approval is skipped, not approved.
require __DIR__ . '/config.php';
require_method('POST');
$user = require_role(['registrar']);
if (!$user['can_approve']) respond(['error' => 'Only the University Registrar or an authorized delegate can approve release.'], 403);
$refs = json_body()['references'] ?? null;
if (!is_array($refs) || !$refs || count($refs) > 50) respond(['error' => 'Select 1 to 50 requests.'], 422);
$done = []; $skipped = [];
foreach (array_unique(array_map('strval', $refs)) as $ref) {
    $s = db()->prepare(REQUEST_SELECT . ' WHERE r.reference_number = ?');
    $s->execute([$ref]);
    $r = $s->fetch();
    if (!$r || $r['status'] !== 'Pending Approval') { $skipped[] = $ref; continue; }
    $pdo = db();
    $pdo->beginTransaction();
    try {
        set_status($r, 'Ready for Release', 'Final approval recorded (batch).', $user['user_id'],
            ['approved_by' => $user['user_id'], 'claim_code' => bin2hex(random_bytes(16))],
            "Your {$r['document_name']} ($ref) is ready for release on or after " . date('M j, Y', strtotime((string) $r['release_date'])) . '. Open RegiTrack to show your QR claim stub and bring your valid ID.', 'ready');
        log_activity($user['user_id'], 'Request action: approve (batch)', $ref);
        $pdo->commit();
        $done[] = $ref;
    } catch (Throwable $e) {
        $pdo->rollBack();
        error_log('RegiTrack batch approve failed: ' . $e->getMessage());
        $skipped[] = $ref;
    }
}
respond(['approved' => $done, 'skipped' => $skipped]);

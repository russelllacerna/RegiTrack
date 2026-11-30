<?php
// GET ?code= -> release desk finds a request by the code in its QR claim stub (FR19).
require __DIR__ . '/config.php';
require_method('GET');
require_role(['registrar']);
$code = str_field($_GET, 'code', 64);
$s = db()->prepare(REQUEST_SELECT . ' WHERE r.claim_code = ?');
$s->execute([$code]);
$r = $s->fetch();
if (!$r) respond(['error' => 'No request is waiting for release with this QR code. It may be invalid or already used.'], 404);
$a = db()->prepare('SELECT attachment_id, attachment_type FROM attachments WHERE request_id = ? ORDER BY attachment_id');
$a->execute([$r['request_id']]);
respond(['request' => request_out($r), 'files' => array_map(fn($x) => ['id' => (int) $x['attachment_id'], 'type' => $x['attachment_type']], $a->fetchAll())]);

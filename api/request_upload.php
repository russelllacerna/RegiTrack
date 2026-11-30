<?php
// POST (multipart) {reference, attachmentType, file} -> a student uploads a missing requirement.
require __DIR__ . '/config.php';
require_method('POST');
$user = require_role(['student']);
$b = form_body();
$r = find_request(str_field($b, 'reference', 20));
if ((int) $r['student_user_id'] !== $user['user_id']) respond(['error' => 'Request not found.'], 404);
if (!in_array($r['status'], ['Submitted', 'Verification', 'Requirements Incomplete'], true)) {
    respond(['error' => 'Files can only be added while the request is being verified.'], 409);
}
$type = (string) ($b['attachmentType'] ?? '');
if (!in_array($type, ['Valid ID', 'Authorization Letter', 'Representative ID'], true)) respond(['error' => 'Choose the kind of file.'], 422);
[$name, $mime, $orig] = store_upload('file');
db()->prepare('INSERT INTO attachments (request_id, attachment_type, file_name, file_path, mime_type, uploaded_at) VALUES (?, ?, ?, ?, ?, ?)')
    ->execute([$r['request_id'], $type, $orig, $name, $mime, now()]);
if ($r['status'] === 'Requirements Incomplete') {
    set_status($r, 'Verification', "Student uploaded a missing requirement ($type).", $user['user_id']);
}
log_activity($user['user_id'], 'Uploaded requirement', $r['reference_number']);
respond(['ok' => true]);

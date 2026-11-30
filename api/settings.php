<?php
// POST {emailOff: [...]} -> which events a student does not want by email (FR6).
// POST {currentPassword, newPassword} -> change password.
require __DIR__ . '/config.php';
require_method('POST');
$user = require_role(['student', 'registrar', 'office', 'admin']);
$b = json_body();
if (isset($b['emailOff'])) {
    $off = array_values(array_intersect(EMAIL_EVENTS, is_array($b['emailOff']) ? $b['emailOff'] : []));
    db()->prepare('UPDATE users SET email_preferences = ? WHERE user_id = ?')->execute([json_encode($off), $user['user_id']]);
    log_activity($user['user_id'], 'Changed email preferences');
    respond(['ok' => true, 'emailOff' => $off]);
}
if (isset($b['email'])) {
    $email = strtolower(str_field($b, 'email', 150));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) respond(['error' => 'Enter a valid email address.'], 422);
    $d = db()->prepare('SELECT COUNT(*) FROM users WHERE email = ? AND user_id <> ?');
    $d->execute([$email, $user['user_id']]);
    if ((int) $d->fetchColumn() > 0) respond(['error' => 'That email is already used by another account.'], 409);
    $old = $user['email'];
    db()->prepare('UPDATE users SET email = ? WHERE user_id = ?')->execute([$email, $user['user_id']]);
    log_activity($user['user_id'], 'Changed email address');
    if ($old !== $email) send_mail($old, $user['full_name'], 'Your RegiTrack email was changed', email_html($user['full_name'], "Your sign-in email was changed to $email. If this was not you, contact the Registrar's Office right away."));
    respond(['ok' => true, 'email' => $email]);
}
$cur = isset($b['currentPassword']) && is_string($b['currentPassword']) ? $b['currentPassword'] : '';
$new = isset($b['newPassword']) && is_string($b['newPassword']) ? $b['newPassword'] : '';
$s = db()->prepare('SELECT password_hash FROM users WHERE user_id = ?');
$s->execute([$user['user_id']]);
if (!password_verify($cur, (string) $s->fetchColumn())) respond(['error' => 'Your current password is incorrect.'], 422);
if (strlen($new) < 8 || !preg_match('/[A-Za-z]/', $new) || !preg_match('/\d/', $new)) {
    respond(['error' => 'New password must be at least 8 characters and include a letter and a number.'], 422);
}
db()->prepare('UPDATE users SET password_hash = ?, password_changed_at = ? WHERE user_id = ?')->execute([password_hash($new, PASSWORD_DEFAULT), now(), $user['user_id']]);
log_activity($user['user_id'], 'Changed password');
send_mail($user['email'], $user['full_name'], 'Your RegiTrack password was changed',
    email_html($user['full_name'], 'Your password was changed on ' . date('M j, Y g:i A') . '. If this was not you, contact the Registrar\'s Office right away.'));
respond(['ok' => true]);

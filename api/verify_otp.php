<?php
// POST {code} -> step 2 of sign-in: checks the emailed code and opens the session (FR1).
require __DIR__ . '/config.php';
require_method('POST');

$code = str_field(json_body(), 'code', 6);
$uid = (int) ($_SESSION['pending_user_id'] ?? 0);
if ($uid === 0 || time() - (int) ($_SESSION['pending_at'] ?? 0) > OTP_MINUTES * 60 + 60) {
    respond(['error' => 'Your sign-in session expired. Please sign in again.'], 401);
}
$stmt = db()->prepare('SELECT * FROM users WHERE user_id = ?');
$stmt->execute([$uid]);
$u = $stmt->fetch();
if (!$u || !$u['otp_hash'] || strtotime((string) $u['otp_expires_at']) < time()) {
    respond(['error' => 'The code has expired. Request a new code.'], 401);
}
if ((int) $u['otp_attempts'] >= MAX_FAILED_LOGINS) {
    db()->prepare('UPDATE users SET otp_hash = NULL WHERE user_id = ?')->execute([$uid]);
    respond(['error' => 'Too many wrong codes. Please sign in again.'], 429);
}
if (!preg_match('/^\d{6}$/', $code) || !password_verify($code, $u['otp_hash'])) {
    db()->prepare('UPDATE users SET otp_attempts = otp_attempts + 1 WHERE user_id = ?')->execute([$uid]);
    respond(['error' => 'Incorrect code.'], 401);
}
db()->prepare('UPDATE users SET otp_hash = NULL, otp_expires_at = NULL, otp_attempts = 0 WHERE user_id = ?')->execute([$uid]);
session_regenerate_id(true); // new session ID after sign-in prevents session fixation
unset($_SESSION['pending_user_id'], $_SESSION['pending_at']);
$_SESSION['user_id'] = $uid;
$_SESSION['last_seen'] = time();
log_activity($uid, 'Signed in');
respond(['user' => public_user($u)]);

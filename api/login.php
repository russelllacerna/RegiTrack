<?php
// POST {username, password} -> step 1 of sign-in. On success a code is emailed (FR1, FR22).
require __DIR__ . '/config.php';
require __DIR__ . '/_otp.php';
require_method('POST');

$body = json_body();
$username = strtolower(str_field($body, 'username', 50)); // username or student number
$password = isset($body['password']) && is_string($body['password']) ? $body['password'] : '';
if ($password === '') {
    respond(['error' => 'Missing required field: password.'], 422);
}

// Students may sign in with their username or their student number.
$stmt = db()->prepare('SELECT u.* FROM users u LEFT JOIN student_profiles sp ON sp.user_id = u.user_id WHERE u.username = ? OR sp.student_number = ?');
$stmt->execute([$username, $username]);
$user = $stmt->fetch();

if ($user && $user['locked_until'] && strtotime($user['locked_until']) > time()) {
    respond(['error' => 'Too many failed attempts. Sign-in is locked until ' . date('g:i A', strtotime($user['locked_until'])) . '.'], 429);
}
// Same message for a wrong username or a wrong password, so accounts cannot be guessed.
if (!$user || !password_verify($password, $user['password_hash'])) {
    if ($user) {
        $fails = (int) $user['failed_attempts'] + 1;
        $lock = $fails >= MAX_FAILED_LOGINS ? date('Y-m-d H:i:s', time() + LOCK_MINUTES * 60) : null;
        db()->prepare('UPDATE users SET failed_attempts = ?, locked_until = ? WHERE user_id = ?')
            ->execute([$lock ? 0 : $fails, $lock, $user['user_id']]);
        log_activity((int) $user['user_id'], $lock ? 'Sign-in locked after failed attempts' : 'Failed sign-in', $username);
        if ($lock) {
            send_mail($user['email'], $user['full_name'], 'RegiTrack sign-in locked',
                email_html($user['full_name'], 'Your RegiTrack account was locked for ' . LOCK_MINUTES . ' minutes after ' . MAX_FAILED_LOGINS . ' failed sign-in attempts. If this was not you, change your password.'));
        }
    }
    respond(['error' => 'Invalid username or password.'], 401);
}
if ($user['account_status'] !== 'Active') {
    respond(['error' => 'This account is inactive. Please contact the Registrar\'s Office.'], 403);
}
db()->prepare('UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE user_id = ?')->execute([$user['user_id']]);

session_regenerate_id(true);
unset($_SESSION['user_id']);
$dev = issue_otp($user);
$out = ['otpRequired' => true, 'email' => mask_email($user['email'])];
if ($dev !== null) $out['devCode'] = $dev;
respond($out);

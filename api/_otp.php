<?php
// Shared helper: creates and sends a 6-digit sign-in code (two-step sign-in, FR1).
function issue_otp(array $u): ?string
{
    global $MAIL_MODE, $SHOW_DEV_CODE;
    $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
    db()->prepare('UPDATE users SET otp_hash = ?, otp_expires_at = ?, otp_attempts = 0 WHERE user_id = ?')
        ->execute([password_hash($code, PASSWORD_DEFAULT), date('Y-m-d H:i:s', time() + OTP_MINUTES * 60), $u['user_id']]);
    $_SESSION['pending_user_id'] = (int) $u['user_id'];
    $_SESSION['pending_at'] = time();
    send_mail($u['email'], $u['full_name'], 'Your RegiTrack sign-in code',
        email_html($u['full_name'], "Your RegiTrack sign-in code is $code. It expires in " . OTP_MINUTES . ' minutes. If you did not try to sign in, change your password.'));
    return ($MAIL_MODE !== 'smtp' && $SHOW_DEV_CODE) ? $code : null;
}

function mask_email(string $e): string
{
    [$a, $b] = array_pad(explode('@', $e, 2), 2, '');
    return mb_substr($a, 0, 1) . str_repeat('*', max(2, mb_strlen($a) - 1)) . '@' . $b;
}

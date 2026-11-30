<?php
// POST -> sends a new sign-in code to the account that passed step 1.
require __DIR__ . '/config.php';
require __DIR__ . '/_otp.php';
require_method('POST');
json_body();
$uid = (int) ($_SESSION['pending_user_id'] ?? 0);
if ($uid === 0) respond(['error' => 'Please sign in again.'], 401);
if (time() - (int) ($_SESSION['pending_at'] ?? 0) < 30) respond(['error' => 'Please wait 30 seconds before requesting a new code.'], 429);
$stmt = db()->prepare('SELECT * FROM users WHERE user_id = ?');
$stmt->execute([$uid]);
$u = $stmt->fetch();
if (!$u) respond(['error' => 'Please sign in again.'], 401);
$dev = issue_otp($u);
$out = ['ok' => true];
if ($dev !== null) $out['devCode'] = $dev;
respond($out);

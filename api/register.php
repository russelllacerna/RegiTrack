<?php
// POST -> student self-registration with privacy consent (FR1). Staff accounts are created by the Administrator.
require __DIR__ . '/config.php';
require_method('POST');
$b = json_body();

$name   = str_field($b, 'fullName', 150);
$user   = strtolower(str_field($b, 'username', 50));
$email  = strtolower(str_field($b, 'email', 150));
$number = str_field($b, 'studentNumber', 20);
$course = str_field($b, 'course', 100);
$years  = str_field($b, 'yearsAttended', 20);
$level  = str_field($b, 'programLevel', 20);
$coord  = str_field($b, 'coordinator', 150, false);
$pass   = isset($b['password']) && is_string($b['password']) ? $b['password'] : '';

if (!preg_match('/^[a-z0-9._-]{4,50}$/', $user)) respond(['error' => 'Username must be 4–50 letters, numbers, dots, dashes or underscores.'], 422);
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) respond(['error' => 'Enter a valid email address.'], 422);
if (!preg_match('/^\d{4}-\d{5}$/', $number)) respond(['error' => 'Student number must look like 2023-00001.'], 422);
if (!in_array($level, ['Undergraduate', 'Graduate'], true)) respond(['error' => 'Choose a program level.'], 422);
if ($level === 'Graduate' && $coord === null) respond(['error' => 'Graduate students must enter their coordinator.'], 422);
if (strlen($pass) < 8 || !preg_match('/[A-Za-z]/', $pass) || !preg_match('/\d/', $pass)) {
    respond(['error' => 'Password must be at least 8 characters and include a letter and a number.'], 422);
}
if (empty($b['privacyConsent'])) respond(['error' => 'Please agree to the privacy notice to create an account.'], 422);

$chk = db()->prepare('SELECT
    (SELECT COUNT(*) FROM users WHERE username = ?) + (SELECT COUNT(*) FROM users WHERE email = ?) AS u,
    (SELECT COUNT(*) FROM student_profiles WHERE student_number = ?) AS s');
$chk->execute([$user, $email, $number]);
$c = $chk->fetch();
if ((int) $c['u'] > 0 || (int) $c['s'] > 0) {
    respond(['error' => 'An account already exists for that username, email, or student number.'], 409);
}

$pdo = db();
$pdo->beginTransaction();
try {
    $pdo->prepare('INSERT INTO users (full_name, username, email, password_hash, role, account_status, can_approve, created_at)
                   VALUES (?, ?, ?, ?, ?, ?, 0, ?)')
        ->execute([$name, $user, $email, password_hash($pass, PASSWORD_DEFAULT), 'student', 'Active', now()]);
    $uid = (int) $pdo->lastInsertId();
    $pdo->prepare('INSERT INTO student_profiles (user_id, student_number, course, years_attended, program_level, coordinator) VALUES (?, ?, ?, ?, ?, ?)')
        ->execute([$uid, $number, $course, $years, $level, $coord]);
    log_activity($uid, 'Registered student account', $number);
    $pdo->commit();
} catch (Throwable $e) {
    $pdo->rollBack();
    error_log('RegiTrack register failed: ' . $e->getMessage());
    respond(['error' => 'The account could not be created.'], 500);
}
respond(['ok' => true], 201);

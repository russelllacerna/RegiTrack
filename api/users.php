<?php
// Administrator account management (FR13).
// GET -> all accounts. POST {action: create|update, ...}.
require __DIR__ . '/config.php';
$admin = require_role(['admin']);
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $rows = db()->query('SELECT u.user_id, u.full_name, u.username, u.email, u.role, u.office, u.account_status, u.can_approve, u.locked_until, u.created_at, sp.student_number,
                                  (SELECT MAX(a.created_at) FROM activity_log a WHERE a.user_id = u.user_id AND a.action = \'Signed in\') AS last_sign_in
                           FROM users u LEFT JOIN student_profiles sp ON sp.user_id = u.user_id ORDER BY u.role, u.full_name')->fetchAll();
    respond(['users' => array_map(fn($u) => [
        'id' => (int) $u['user_id'], 'name' => $u['full_name'], 'username' => $u['username'], 'email' => $u['email'],
        'role' => $u['role'], 'office' => $u['office'] ?? '', 'status' => $u['account_status'], 'canApprove' => (bool) $u['can_approve'],
        'locked' => $u['locked_until'] && strtotime($u['locked_until']) > time(), 'studentNumber' => $u['student_number'] ?? '', 'lastSignIn' => $u['last_sign_in'] ?? null,
    ], $rows)]);
}
require_method('POST');
$b = json_body();
$action = (string) ($b['action'] ?? '');

if ($action === 'create') {
    $role = (string) ($b['role'] ?? '');
    if (!in_array($role, ['registrar', 'office', 'admin'], true)) respond(['error' => 'Students register themselves; choose a staff role.'], 422);
    $office = $role === 'office' ? (string) ($b['office'] ?? '') : null;
    if ($role === 'office' && !in_array($office, OFFICES, true)) respond(['error' => 'Choose the clearance office.'], 422);
    $name = str_field($b, 'name', 150);
    $username = strtolower(str_field($b, 'username', 50));
    $email = strtolower(str_field($b, 'email', 150));
    if (!preg_match('/^[a-z0-9._-]{4,50}$/', $username)) respond(['error' => 'Username must be 4–50 letters, numbers, dots, dashes or underscores.'], 422);
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) respond(['error' => 'Enter a valid email address.'], 422);
    // A random temporary password is emailed; the user changes it in Settings.
    $temp = substr(str_replace(['+', '/', '='], '', base64_encode(random_bytes(9))), 0, 10) . '7a';
    try {
        db()->prepare('INSERT INTO users (full_name, username, email, password_hash, role, office, account_status, can_approve, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
            ->execute([$name, $username, $email, password_hash($temp, PASSWORD_DEFAULT), $role, $office, 'Active', ($role === 'registrar' && !empty($b['canApprove'])) ? 1 : 0, now()]);
    } catch (PDOException $e) {
        respond(['error' => 'That username or email is already used.'], 409);
    }
    send_mail($email, $name, 'Your RegiTrack account', email_html($name,
        "An account was created for you. Username: $username. Temporary password: $temp. Please sign in and change your password in Settings."));
    log_activity($admin['user_id'], 'Created account', $username);
    respond(['ok' => true], 201);
}

if ($action === 'update') {
    $id = filter_var($b['id'] ?? null, FILTER_VALIDATE_INT);
    $s = db()->prepare('SELECT * FROM users WHERE user_id = ?');
    $s->execute([$id === false ? 0 : $id]);
    $u = $s->fetch();
    if (!$u) respond(['error' => 'Account not found.'], 404);
    if ((int) $u['user_id'] === $admin['user_id'] && isset($b['status']) && $b['status'] !== 'Active') {
        respond(['error' => 'You cannot deactivate your own account.'], 422);
    }
    $status = in_array($b['status'] ?? $u['account_status'], ['Active', 'Inactive'], true) ? ($b['status'] ?? $u['account_status']) : $u['account_status'];
    $canApprove = $u['role'] === 'registrar' && array_key_exists('canApprove', $b) ? (empty($b['canApprove']) ? 0 : 1) : (int) $u['can_approve'];
    $unlock = !empty($b['unlock']);
    db()->prepare('UPDATE users SET account_status = ?, can_approve = ?' . ($unlock ? ', locked_until = NULL, failed_attempts = 0' : '') . ' WHERE user_id = ?')
        ->execute([$status, $canApprove, $u['user_id']]);
    log_activity($admin['user_id'], 'Updated account (status ' . $status . ', approve ' . $canApprove . ($unlock ? ', unlocked' : '') . ')', $u['username']);
    respond(['ok' => true]);
}
respond(['error' => 'Unknown action.'], 422);

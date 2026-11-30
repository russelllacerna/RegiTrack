<?php
// GET -> the signed-in user, unread notifications, and the student profile for students.
require __DIR__ . '/config.php';
require_method('GET');

$user = require_role(['student', 'registrar', 'office', 'admin']);
$out = ['user' => public_user($user) + ['id' => $user['user_id']]];
$out['emailOff'] = $user['email_preferences'] ? (json_decode($user['email_preferences'], true) ?: []) : [];
$n = db()->prepare('SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0');
$n->execute([$user['user_id']]);
$out['unread'] = (int) $n->fetchColumn();
$pc = db()->prepare('SELECT password_changed_at, created_at FROM users WHERE user_id = ?');
$pc->execute([$user['user_id']]);
$row = $pc->fetch();
$out['passwordChanged'] = $row['password_changed_at'] ?? $row['created_at'];
$ls = db()->prepare("SELECT created_at FROM activity_log WHERE user_id = ? AND action = 'Signed in' ORDER BY log_id DESC LIMIT 1 OFFSET 1");
$ls->execute([$user['user_id']]);
$out['previousSignIn'] = $ls->fetchColumn() ?: null;

if ($user['role'] === 'student') {
    $p = student_profile($user['user_id']);
    $out['profile'] = [
        'studentNumber' => $p['student_number'], 'course' => $p['course'], 'yearAttended' => $p['years_attended'],
        'programLevel' => $p['program_level'], 'coordinator' => $p['coordinator'] ?? '',
    ];
}
respond($out);

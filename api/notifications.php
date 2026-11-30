<?php
// GET -> the user's notifications (FR6). POST -> mark all as read.
require __DIR__ . '/config.php';
$user = require_role(['student', 'registrar', 'office', 'admin']);
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    json_body();
    db()->prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?')->execute([$user['user_id']]);
    respond(['ok' => true]);
}
$s = db()->prepare('SELECT n.*, r.reference_number FROM notifications n LEFT JOIN requests r ON r.request_id = n.request_id
                     WHERE n.user_id = ? ORDER BY n.notification_id DESC LIMIT 50');
$s->execute([$user['user_id']]);
respond(['notifications' => array_map(fn($n) => [
    'message' => $n['message'], 'event' => $n['event'] ?? 'status', 'reference' => $n['reference_number'] ?? '', 'read' => (bool) $n['is_read'],
    'emailed' => (bool) $n['email_sent'], 'at' => $n['created_at'],
], $s->fetchAll())]);

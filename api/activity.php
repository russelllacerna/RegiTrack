<?php
// GET -> latest 200 entries of the activity log (admin, FR22).
require __DIR__ . '/config.php';
require_method('GET');
require_role(['admin']);
respond(['activity' => array_map(fn($a) => ['at' => $a['created_at'], 'user' => $a['full_name'] ?? 'Unknown', 'role' => $a['role'] ?? '', 'action' => $a['action'], 'target' => $a['target'] ?? '', 'ip' => $a['ip_address'] ?? ''],
    db()->query('SELECT a.*, u.full_name, u.role FROM activity_log a LEFT JOIN users u ON u.user_id = a.user_id ORDER BY a.log_id DESC LIMIT 200')->fetchAll())]);

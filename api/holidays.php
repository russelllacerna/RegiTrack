<?php
// GET -> holiday calendar. POST {action:add,date,description} | {action:delete,id} (admin, FR20).
require __DIR__ . '/config.php';
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    require_role(['registrar', 'admin']);
    respond(['holidays' => array_map(fn($h) => ['id' => (int) $h['holiday_id'], 'date' => $h['holiday_date'], 'description' => $h['description']],
        db()->query('SELECT * FROM holidays ORDER BY holiday_date')->fetchAll())]);
}
require_method('POST');
$admin = require_role(['admin']);
$b = json_body();
if (($b['action'] ?? '') === 'delete') {
    db()->prepare('DELETE FROM holidays WHERE holiday_id = ?')->execute([(int) ($b['id'] ?? 0)]);
    log_activity($admin['user_id'], 'Removed holiday', (string) ($b['id'] ?? ''));
    respond(['ok' => true]);
}
$date = date_field($b, 'date');
$desc = str_field($b, 'description', 100);
try {
    db()->prepare('INSERT INTO holidays (holiday_date, description) VALUES (?, ?)')->execute([$date, $desc]);
} catch (PDOException $e) {
    respond(['error' => 'That date is already in the calendar.'], 409);
}
log_activity($admin['user_id'], 'Added holiday', $date);
respond(['ok' => true]);

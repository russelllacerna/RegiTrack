<?php
// GET -> latest status changes across all requests, for the Registrar dashboard.
require __DIR__ . '/config.php';
require_method('GET');
require_role(['registrar', 'admin']);
$rows = db()->query('SELECT h.status, h.remarks, h.changed_at, u.full_name, r.reference_number
                       FROM status_history h JOIN users u ON u.user_id = h.changed_by JOIN requests r ON r.request_id = h.request_id
                      ORDER BY h.history_id DESC LIMIT 8')->fetchAll();
respond(['recent' => array_map(fn($h) => ['who' => $h['full_name'], 'status' => $h['status'], 'remarks' => $h['remarks'] ?? '',
    'reference' => $h['reference_number'], 'at' => $h['changed_at']], $rows)]);

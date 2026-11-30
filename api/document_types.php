<?php
// GET -> document types (active only for students; all for admin).
// POST -> admin creates or updates a type: fee, processing days, clearance (FR20).
require __DIR__ . '/config.php';
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $user = require_role(['student', 'registrar', 'admin']);
    $sql = 'SELECT * FROM document_types' . ($user['role'] === 'admin' ? '' : ' WHERE is_active = 1') . ' ORDER BY document_type_id';
    respond(['documentTypes' => array_map(fn($d) => [
        'id' => (int) $d['document_type_id'], 'name' => $d['name'], 'description' => $d['description'] ?? '',
        'fee' => (float) $d['fee'], 'processingDays' => (int) $d['processing_days'],
        'requiresClearance' => (bool) $d['requires_clearance'], 'active' => (bool) $d['is_active'],
    ], db()->query($sql)->fetchAll())]);
}
require_method('POST');
$user = require_role(['admin']);
$b = json_body();
$name = str_field($b, 'name', 100);
$fee = filter_var($b['fee'] ?? null, FILTER_VALIDATE_FLOAT);
$days = filter_var($b['processingDays'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 60]]);
if ($fee === false || $fee < 0 || $fee > 100000) respond(['error' => 'Enter a valid fee.'], 422);
if ($days === false) respond(['error' => 'Processing days must be from 1 to 60.'], 422);
$vals = [$name, str_field($b, 'description', 500, false), $fee, $days, empty($b['requiresClearance']) ? 0 : 1, empty($b['active']) ? 0 : 1];
$id = filter_var($b['id'] ?? null, FILTER_VALIDATE_INT);
try {
    if ($id) {
        $vals[] = $id;
        db()->prepare('UPDATE document_types SET name = ?, description = ?, fee = ?, processing_days = ?, requires_clearance = ?, is_active = ? WHERE document_type_id = ?')->execute($vals);
    } else {
        db()->prepare('INSERT INTO document_types (name, description, fee, processing_days, requires_clearance, is_active) VALUES (?, ?, ?, ?, ?, ?)')->execute($vals);
    }
} catch (PDOException $e) {
    respond(['error' => 'A document type with that name already exists.'], 409);
}
log_activity($user['user_id'], ($id ? 'Updated' : 'Added') . ' document type', $name);
respond(['ok' => true]);

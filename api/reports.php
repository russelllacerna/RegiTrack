<?php
// GET ?from=&to= -> request volume, document types, processing status and payments (FR12).
require __DIR__ . '/config.php';
require_method('GET');
require_role(['registrar', 'admin']);
$from = date_field($_GET, 'from', false) ?? date('Y-m-01');
$to   = date_field($_GET, 'to', false) ?? today();
if ($from > $to) respond(['error' => 'The start date must be before the end date.'], 422);
$range = [$from . ' 00:00:00', $to . ' 23:59:59'];
$q = function (string $sql) use ($range) { $s = db()->prepare($sql); $s->execute($range); return $s->fetchAll(); };
$byStatus = $q('SELECT status, COUNT(*) AS n FROM requests WHERE submitted_at BETWEEN ? AND ? GROUP BY status ORDER BY n DESC');
$byDoc = $q('SELECT dt.name, COUNT(*) AS n FROM requests r JOIN document_types dt ON dt.document_type_id = r.document_type_id
              WHERE r.submitted_at BETWEEN ? AND ? GROUP BY dt.name ORDER BY n DESC');
$pay = $q("SELECT COUNT(*) AS n, COALESCE(SUM(p.amount_due),0) AS total FROM payments p JOIN requests r ON r.request_id = p.request_id
            WHERE p.status = 'Paid' AND r.submitted_at BETWEEN ? AND ?")[0];
$rel = $q("SELECT COUNT(*) AS n FROM requests WHERE status = 'Released' AND submitted_at BETWEEN ? AND ?")[0];
$late = $q("SELECT COUNT(*) AS n FROM requests WHERE status = 'Released' AND release_date IS NOT NULL
             AND released_at IS NOT NULL AND DATE(released_at) > release_date AND submitted_at BETWEEN ? AND ?")[0];
respond([
    'from' => $from, 'to' => $to,
    'total' => array_sum(array_map(fn($x) => (int) $x['n'], $byStatus)),
    'byStatus' => array_map(fn($x) => ['label' => $x['status'], 'count' => (int) $x['n']], $byStatus),
    'byDocument' => array_map(fn($x) => ['label' => $x['name'], 'count' => (int) $x['n']], $byDoc),
    'paidCount' => (int) $pay['n'], 'paidTotal' => (float) $pay['total'],
    'released' => (int) $rel['n'], 'releasedLate' => (int) $late['n'],
]);

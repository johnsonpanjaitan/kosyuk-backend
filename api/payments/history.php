<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/helpers.php';

requireMethod('GET');
$user = requireAuth();

$role = strtoupper((string) ($user['role'] ?? ''));
$userId = (int) $user['id'];
$statusFilter = strtoupper(trim((string) ($_GET['status'] ?? '')));
$allowedStatuses = ['PENDING', 'PAID', 'FAILED', 'EXPIRED'];

$where = [];
$params = [];

if ($role === 'SEEKER') {
    $where[] = 'b.seeker_id = ?';
    $params[] = $userId;
} elseif ($role === 'OWNER') {
    $where[] = 'k.owner_id = ?';
    $params[] = $userId;
}

if ($statusFilter !== '' && in_array($statusFilter, $allowedStatuses, true)) {
    $where[] = 'p.status = ?';
    $params[] = $statusFilter;
}

$whereSql = !empty($where) ? 'WHERE ' . implode(' AND ', $where) : '';

$sql = "SELECT p.id, p.booking_id, p.order_id, p.amount, p.status, p.method, p.paid_at, p.created_at,
               b.start_date, b.duration_months, b.status AS booking_status,
               r.room_number, k.id AS kos_id, k.name AS kos_name,
               u.name AS seeker_name, u.email AS seeker_email
        FROM `payments` p
        JOIN `bookings` b ON p.booking_id = b.id
        JOIN `rooms` r ON b.room_id = r.id
        JOIN `kos` k ON r.kos_id = k.id
        JOIN `users` u ON b.seeker_id = u.id
        $whereSql
        ORDER BY p.created_at DESC";

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$rows = $stmt->fetchAll();

$paidRows = array_filter($rows, static fn($item) => strtoupper((string) $item['status']) === 'PAID');
$totalPaidAmount = array_sum(array_map(static fn($item) => (int) $item['amount'], $paidRows));

jsonResponse([
    'success' => true,
    'data'    => $rows,
    'summary' => [
        'totalTransactions' => count($rows),
        'paidCount'         => count($paidRows),
        'totalPaidAmount'   => (int) $totalPaidAmount,
    ],
]);
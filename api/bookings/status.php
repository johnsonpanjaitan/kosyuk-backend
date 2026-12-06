<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/helpers.php';

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'POST');
if (!in_array($method, ['PATCH', 'POST', 'PUT'], true)) {
    jsonResponse(['success' => false, 'message' => 'Method tidak diizinkan'], 405);
}

$user = requireAuth();
$input = getJsonInput();
$bookingId = (int) ($_GET['id'] ?? $input['id'] ?? $input['booking_id'] ?? 0);
$requestedStatus = strtoupper(trim((string) ($input['status'] ?? 'CANCELLED')));

if ($bookingId <= 0) {
    jsonResponse(['success' => false, 'message' => 'ID booking tidak valid'], 400);
}

if (!in_array($requestedStatus, ['PENDING_PAYMENT', 'PAID', 'CANCELLED', 'EXPIRED'], true)) {
    jsonResponse(['success' => false, 'message' => 'Status booking tidak valid'], 400);
}

$stmt = $pdo->prepare(
    'SELECT b.id, b.room_id, b.seeker_id, b.status, k.owner_id
     FROM `bookings` b
     JOIN `rooms` r ON b.room_id = r.id
     JOIN `kos` k ON r.kos_id = k.id
     WHERE b.id = ? LIMIT 1'
);
$stmt->execute([$bookingId]);
$booking = $stmt->fetch();

if (!$booking) {
    jsonResponse(['success' => false, 'message' => 'Data booking tidak ditemukan'], 404);
}

$userId = (int) $user['id'];
$role = strtoupper((string) ($user['role'] ?? ''));
$isOwnerOrAdmin = ($role === 'ADMIN') || ((int) $booking['owner_id'] === $userId);
$isSeekerCancelling = ((int) $booking['seeker_id'] === $userId) && ($requestedStatus === 'CANCELLED');

if (!$isOwnerOrAdmin && !$isSeekerCancelling) {
    jsonResponse(['success' => false, 'message' => 'Tidak memiliki akses mengubah status booking ini'], 403);
}

$pdo->beginTransaction();
try {
    $updBooking = $pdo->prepare('UPDATE `bookings` SET status = ? WHERE id = ?');
    $updBooking->execute([$requestedStatus, $bookingId]);

    if ($requestedStatus === 'PAID') {
        $updRoom = $pdo->prepare('UPDATE `rooms` SET status = \'OCCUPIED\' WHERE id = ?');
        $updRoom->execute([(int) $booking['room_id']]);
    } elseif (in_array($requestedStatus, ['CANCELLED', 'EXPIRED'], true)) {
        $updRoom = $pdo->prepare('UPDATE `rooms` SET status = \'AVAILABLE\' WHERE id = ?');
        $updRoom->execute([(int) $booking['room_id']]);
    }

    $pdo->commit();

    jsonResponse([
        'success' => true,
        'message' => 'Status booking berhasil diperbarui',
        'data'    => ['id' => $bookingId, 'status' => $requestedStatus],
    ]);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    jsonResponse(['success' => false, 'message' => 'Gagal memperbarui status booking'], 500);
}
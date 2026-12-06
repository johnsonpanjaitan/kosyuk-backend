<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/helpers.php';

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'POST');
if (!in_array($method, ['PATCH', 'POST', 'PUT'], true)) {
    jsonResponse(['success' => false, 'message' => 'Method tidak diizinkan'], 405);
}

$user = requireAuth(['OWNER', 'ADMIN']);
$input = getJsonInput();
$bookingId = (int) ($_GET['bookingId'] ?? $_GET['booking_id'] ?? $input['booking_id'] ?? $input['bookingId'] ?? 0);
$paymentMethod = trim((string) ($input['method'] ?? 'manual_whatsapp'));
if ($paymentMethod === '') {
    $paymentMethod = 'manual_whatsapp';
}

if ($bookingId <= 0) {
    jsonResponse(['success' => false, 'message' => 'ID booking tidak valid'], 400);
}

$pdo->beginTransaction();
try {
    $stmt = $pdo->prepare(
        'SELECT b.id, b.room_id, b.total_price, b.status AS booking_status,
                k.owner_id, p.id AS payment_id, p.status AS payment_status
         FROM `bookings` b
         JOIN `rooms` r ON b.room_id = r.id
         JOIN `kos` k ON r.kos_id = k.id
         LEFT JOIN `payments` p ON p.booking_id = b.id
         WHERE b.id = ? LIMIT 1 FOR UPDATE'
    );
    $stmt->execute([$bookingId]);
    $row = $stmt->fetch();

    if (!$row) {
        $pdo->rollBack();
        jsonResponse(['success' => false, 'message' => 'Data booking tidak ditemukan'], 404);
    }

    $role = strtoupper((string) ($user['role'] ?? ''));
    if ($role !== 'ADMIN' && (int) $row['owner_id'] !== (int) $user['id']) {
        $pdo->rollBack();
        jsonResponse(['success' => false, 'message' => 'Anda hanya dapat mengonfirmasi pembayaran untuk kos milik sendiri'], 403);
    }

    if (strtoupper((string) $row['booking_status']) === 'PAID' || strtoupper((string) $row['payment_status']) === 'PAID') {
        $pdo->rollBack();
        jsonResponse(['success' => false, 'message' => 'Pembayaran untuk booking ini sudah dikonfirmasi lunas'], 409);
    }

    if (strtoupper((string) $row['booking_status']) !== 'PENDING_PAYMENT') {
        $pdo->rollBack();
        jsonResponse(['success' => false, 'message' => 'Booking tidak dalam status menunggu pembayaran'], 400);
    }

    if (!empty($row['payment_id'])) {
        $updPay = $pdo->prepare(
            'UPDATE `payments`
             SET status = \'PAID\', method = ?, paid_at = NOW(3), updated_at = NOW(3)
             WHERE id = ?'
        );
        $updPay->execute([$paymentMethod, (int) $row['payment_id']]);
    } else {
        $orderId = 'MANUAL-' . $bookingId . '-' . time();
        $insPay = $pdo->prepare(
            'INSERT INTO `payments` (booking_id, order_id, amount, status, method, paid_at, created_at, updated_at)
             VALUES (?, ?, ?, \'PAID\', ?, NOW(3), NOW(3), NOW(3))'
        );
        $insPay->execute([$bookingId, $orderId, (int) $row['total_price'], $paymentMethod]);
    }

    $pdo->prepare('UPDATE `bookings` SET status = \'PAID\' WHERE id = ?')->execute([$bookingId]);
    $pdo->prepare('UPDATE `rooms` SET status = \'OCCUPIED\' WHERE id = ?')->execute([(int) $row['room_id']]);

    $pdo->commit();

    jsonResponse([
        'success' => true,
        'message' => 'Pembayaran dikonfirmasi lunas dan status kamar diperbarui menjadi terisi',
        'data'    => [
            'booking_id'     => $bookingId,
            'booking_status' => 'PAID',
            'room_id'        => (int) $row['room_id'],
            'room_status'    => 'OCCUPIED',
            'payment_status' => 'PAID',
            'method'         => $paymentMethod,
        ],
    ]);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    jsonResponse(['success' => false, 'message' => 'Gagal mengonfirmasi pembayaran'], 500);
}
<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/helpers.php';

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$user = requireAuth();

if ($method === 'GET') {
    $role = strtoupper((string) ($user['role'] ?? ''));
    $userId = (int) $user['id'];

    if ($role === 'OWNER') {
        $stmt = $pdo->prepare(
            'SELECT b.*, r.room_number, r.status AS room_status,
                    k.id AS kos_id, k.name AS kos_name, k.address AS kos_address,
                    u.name AS seeker_name, u.email AS seeker_email
             FROM `bookings` b
             JOIN `rooms` r ON b.room_id = r.id
             JOIN `kos` k ON r.kos_id = k.id
             JOIN `users` u ON b.seeker_id = u.id
             WHERE k.owner_id = ?
             ORDER BY b.created_at DESC'
        );
        $stmt->execute([$userId]);
    } elseif ($role === 'ADMIN') {
        $stmt = $pdo->query(
            'SELECT b.*, r.room_number, r.status AS room_status,
                    k.id AS kos_id, k.name AS kos_name, k.address AS kos_address,
                    u.name AS seeker_name, u.email AS seeker_email
             FROM `bookings` b
             JOIN `rooms` r ON b.room_id = r.id
             JOIN `kos` k ON r.kos_id = k.id
             JOIN `users` u ON b.seeker_id = u.id
             ORDER BY b.created_at DESC'
        );
    } else {
        $stmt = $pdo->prepare(
            'SELECT b.*, r.room_number, r.status AS room_status,
                    k.id AS kos_id, k.name AS kos_name, k.address AS kos_address, k.price AS monthly_price
             FROM `bookings` b
             JOIN `rooms` r ON b.room_id = r.id
             JOIN `kos` k ON r.kos_id = k.id
             WHERE b.seeker_id = ?
             ORDER BY b.created_at DESC'
        );
        $stmt->execute([$userId]);
    }

    jsonResponse(['success' => true, 'data' => $stmt->fetchAll()]);
}

if ($method === 'POST') {
    $input = getJsonInput();
    $roomId = (int) ($input['room_id'] ?? $input['roomId'] ?? 0);
    $kosId = (int) ($input['kos_id'] ?? $input['kosId'] ?? 0);
    $durationMonths = max(1, (int) ($input['duration_months'] ?? $input['durationMonths'] ?? 1));
    $startDateRaw = trim((string) ($input['start_date'] ?? $input['startDate'] ?? date('Y-m-d')));
    $startDate = date('Y-m-d', strtotime($startDateRaw) ?: time());

    $pdo->beginTransaction();
    try {
        if ($roomId > 0) {
            $roomStmt = $pdo->prepare(
                'SELECT r.id, r.kos_id, r.room_number, r.status, k.price, k.owner_id, k.name AS kos_name
                 FROM `rooms` r
                 JOIN `kos` k ON r.kos_id = k.id
                 WHERE r.id = ? LIMIT 1 FOR UPDATE'
            );
            $roomStmt->execute([$roomId]);
        } elseif ($kosId > 0) {
            $roomStmt = $pdo->prepare(
                'SELECT r.id, r.kos_id, r.room_number, r.status, k.price, k.owner_id, k.name AS kos_name
                 FROM `rooms` r
                 JOIN `kos` k ON r.kos_id = k.id
                 WHERE r.kos_id = ? AND r.status = \'AVAILABLE\'
                 ORDER BY r.id ASC LIMIT 1 FOR UPDATE'
            );
            $roomStmt->execute([$kosId]);
        } else {
            $pdo->rollBack();
            jsonResponse(['success' => false, 'message' => 'room_id atau kos_id wajib diisi'], 400);
        }

        $room = $roomStmt->fetch();
        if (!$room) {
            $pdo->rollBack();
            jsonResponse(['success' => false, 'message' => 'Kamar kosong tidak tersedia'], 404);
        }

        if (strtoupper((string) $room['status']) !== 'AVAILABLE') {
            $pdo->rollBack();
            jsonResponse(['success' => false, 'message' => 'Kamar tersebut sudah terisi'], 400);
        }

        $totalPrice = (int) $room['price'] * $durationMonths;

        $insertBooking = $pdo->prepare(
            'INSERT INTO `bookings` (room_id, seeker_id, start_date, duration_months, total_price, status, created_at)
             VALUES (?, ?, ?, ?, ?, \'PENDING_PAYMENT\', NOW(3))'
        );
        $insertBooking->execute([
            (int) $room['id'],
            (int) $user['id'],
            $startDate,
            $durationMonths,
            $totalPrice,
        ]);
        $bookingId = (int) $pdo->lastInsertId();

        $orderId = 'KOSYUK-' . time() . '-' . strtoupper(bin2hex(random_bytes(3)));
        $insertPayment = $pdo->prepare(
            'INSERT INTO `payments` (booking_id, order_id, amount, status, method, created_at, updated_at)
             VALUES (?, ?, ?, \'PENDING\', \'manual_whatsapp\', NOW(3), NOW(3))'
        );
        $insertPayment->execute([
            $bookingId,
            $orderId,
            $totalPrice,
        ]);

        $pdo->commit();

        jsonResponse([
            'success' => true,
            'message' => 'Pesanan kamar berhasil dibuat. Menunggu konfirmasi pemilik kos.',
            'data'    => [
                'id'              => $bookingId,
                'room_id'         => (int) $room['id'],
                'room_number'     => $room['room_number'],
                'kos_name'        => $room['kos_name'],
                'start_date'      => $startDate,
                'duration_months' => $durationMonths,
                'total_price'     => $totalPrice,
                'status'          => 'PENDING_PAYMENT',
                'order_id'        => $orderId,
            ],
        ], 201);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        jsonResponse(['success' => false, 'message' => 'Gagal membuat booking'], 500);
    }
}

jsonResponse(['success' => false, 'message' => 'Method tidak diizinkan'], 405);
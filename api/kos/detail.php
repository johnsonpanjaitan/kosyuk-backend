<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/helpers.php';

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$id = (int) ($_GET['id'] ?? 0);

if ($id <= 0) {
    jsonResponse(['success' => false, 'message' => 'ID kos tidak valid'], 400);
}

if ($method === 'GET') {
    $stmt = $pdo->prepare(
        'SELECT k.*, u.name AS owner_name, c.name AS city_name, c.province AS city_province
         FROM `kos` k
         LEFT JOIN `users` u ON k.owner_id = u.id
         LEFT JOIN `cities` c ON k.city_id = c.id
         WHERE k.id = ? LIMIT 1'
    );
    $stmt->execute([$id]);
    $kos = $stmt->fetch();

    if (!$kos) {
        jsonResponse(['success' => false, 'message' => 'Data kos tidak ditemukan'], 404);
    }

    $roomsStmt = $pdo->prepare('SELECT id, kos_id, room_number, status FROM `rooms` WHERE kos_id = ? ORDER BY room_number ASC');
    $roomsStmt->execute([$id]);
    $kos['rooms'] = $roomsStmt->fetchAll();

    $photosStmt = $pdo->prepare('SELECT id, kos_id, url, is_cover FROM `kos_photos` WHERE kos_id = ? ORDER BY is_cover DESC, id ASC');
    $photosStmt->execute([$id]);
    $kos['photos'] = $photosStmt->fetchAll();

    $facStmt = $pdo->prepare(
        'SELECT f.id, f.name
         FROM `kos_facilities` kf
         JOIN `facilities` f ON kf.facility_id = f.id
         WHERE kf.kos_id = ?
         ORDER BY f.id ASC'
    );
    $facStmt->execute([$id]);
    $kos['facilities'] = $facStmt->fetchAll();

    jsonResponse(['success' => true, 'data' => $kos]);
}

if ($method === 'DELETE') {
    $user = requireAuth(['OWNER', 'ADMIN']);

    $checkStmt = $pdo->prepare('SELECT id, owner_id FROM `kos` WHERE id = ? LIMIT 1');
    $checkStmt->execute([$id]);
    $kos = $checkStmt->fetch();

    if (!$kos) {
        jsonResponse(['success' => false, 'message' => 'Data kos tidak ditemukan'], 404);
    }

    if (strtoupper((string) $user['role']) !== 'ADMIN' && (int) $kos['owner_id'] !== (int) $user['id']) {
        jsonResponse(['success' => false, 'message' => 'Anda hanya dapat menghapus kos milik sendiri'], 403);
    }

    $delStmt = $pdo->prepare('DELETE FROM `kos` WHERE id = ?');
    $delStmt->execute([$id]);

    jsonResponse(['success' => true, 'message' => 'Data kos berhasil dihapus']);
}

jsonResponse(['success' => false, 'message' => 'Method tidak diizinkan'], 405);
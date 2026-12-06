<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/helpers.php';

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

if ($method === 'GET') {
    $q = trim((string) ($_GET['q'] ?? ''));
    $cityId = isset($_GET['cityId']) && $_GET['cityId'] !== '' ? (int) $_GET['cityId'] : null;
    $type = strtoupper(trim((string) ($_GET['type'] ?? '')));
    $minPrice = isset($_GET['minPrice']) && $_GET['minPrice'] !== '' ? (int) $_GET['minPrice'] : null;
    $maxPrice = isset($_GET['maxPrice']) && $_GET['maxPrice'] !== '' ? (int) $_GET['maxPrice'] : null;
    $sort = trim((string) ($_GET['sort'] ?? 'newest'));
    $page = max(1, (int) ($_GET['page'] ?? 1));
    $limit = max(1, min(50, (int) ($_GET['limit'] ?? 10)));
    $offset = ($page - 1) * $limit;

    $where = [];
    $params = [];

    if ($q !== '') {
        $where[] = '(k.name LIKE ? OR k.address LIKE ? OR k.description LIKE ? OR c.name LIKE ?)';
        $like = '%' . $q . '%';
        $params[] = $like;
        $params[] = $like;
        $params[] = $like;
        $params[] = $like;
    }

    if ($cityId !== null && $cityId > 0) {
        $where[] = 'k.city_id = ?';
        $params[] = $cityId;
    }

    if (in_array($type, ['CAMPUR', 'PUTRA', 'PUTRI'], true)) {
        $where[] = 'k.type = ?';
        $params[] = $type;
    }

    if ($minPrice !== null) {
        $where[] = 'k.price >= ?';
        $params[] = $minPrice;
    }

    if ($maxPrice !== null) {
        $where[] = 'k.price <= ?';
        $params[] = $maxPrice;
    }

    $whereSql = !empty($where) ? 'WHERE ' . implode(' AND ', $where) : '';

    $orderBy = 'k.created_at DESC';
    if ($sort === 'price_asc') {
        $orderBy = 'k.price ASC';
    } elseif ($sort === 'price_desc') {
        $orderBy = 'k.price DESC';
    }

    $countSql = "SELECT COUNT(*)
                 FROM `kos` k
                 LEFT JOIN `cities` c ON k.city_id = c.id
                 $whereSql";
    $countStmt = $pdo->prepare($countSql);
    $countStmt->execute($params);
    $totalItems = (int) $countStmt->fetchColumn();
    $totalPages = $totalItems === 0 ? 0 : (int) ceil($totalItems / $limit);

    $sql = "SELECT
                k.id,
                k.owner_id,
                k.city_id,
                k.name,
                k.type,
                k.price,
                k.address,
                k.description,
                k.is_verified,
                k.created_at,
                k.updated_at,
                u.name AS owner_name,
                c.name AS city_name,
                c.province AS city_province,
                (SELECT kp.url FROM `kos_photos` kp WHERE kp.kos_id = k.id AND kp.is_cover = 1 LIMIT 1) AS cover_photo,
                (SELECT COUNT(*) FROM `rooms` r WHERE r.kos_id = k.id AND r.status = 'AVAILABLE') AS available_rooms,
                (SELECT COUNT(*) FROM `rooms` r WHERE r.kos_id = k.id) AS total_rooms,
                (SELECT ROUND(AVG(rv.rating), 1) FROM `reviews` rv WHERE rv.kos_id = k.id) AS avg_rating
            FROM `kos` k
            LEFT JOIN `users` u ON k.owner_id = u.id
            LEFT JOIN `cities` c ON k.city_id = c.id
            $whereSql
            ORDER BY $orderBy
            LIMIT ? OFFSET ?";

    $stmt = $pdo->prepare($sql);
    $execParams = array_merge($params, [$limit, $offset]);
    $stmt->execute($execParams);
    $rows = $stmt->fetchAll();

    jsonResponse([
        'success' => true,
        'data'    => $rows,
        'meta'    => [
            'page'       => $page,
            'limit'      => $limit,
            'totalItems' => $totalItems,
            'totalPages' => $totalPages,
        ],
    ]);
}

if ($method === 'POST') {
    $user = requireAuth(['OWNER', 'ADMIN']);
    $input = getJsonInput();

    $cityId = (int) ($input['city_id'] ?? $input['cityId'] ?? 0);
    $name = trim((string) ($input['name'] ?? ''));
    $type = strtoupper(trim((string) ($input['type'] ?? 'CAMPUR')));
    $price = (int) ($input['price'] ?? 0);
    $address = trim((string) ($input['address'] ?? ''));
    $description = trim((string) ($input['description'] ?? ''));
    $facilityIds = is_array($input['facilityIds'] ?? null) ? $input['facilityIds'] : [];

    if ($cityId <= 0 || $name === '' || $price <= 0 || $address === '') {
        jsonResponse([
            'success' => false,
            'message' => 'Kota, nama kos, harga, dan alamat wajib diisi'
        ], 400);
    }

    if (!in_array($type, ['CAMPUR', 'PUTRA', 'PUTRI'], true)) {
        $type = 'CAMPUR';
    }

    $cityCheck = $pdo->prepare('SELECT id FROM `cities` WHERE id = ? LIMIT 1');
    $cityCheck->execute([$cityId]);
    if (!$cityCheck->fetch()) {
        jsonResponse([
            'success' => false,
            'message' => 'Kota tidak ditemukan'
        ], 404);
    }

    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare(
            'INSERT INTO `kos` (owner_id, city_id, name, type, price, address, description, is_verified, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, 0, NOW(3), NOW(3))'
        );
        $stmt->execute([
            (int) $user['id'],
            $cityId,
            $name,
            $type,
            $price,
            $address,
            $description,
        ]);

        $kosId = (int) $pdo->lastInsertId();

        if (!empty($facilityIds)) {
            $facStmt = $pdo->prepare('INSERT IGNORE INTO `kos_facilities` (kos_id, facility_id) VALUES (?, ?)');
            foreach (array_unique(array_map('intval', $facilityIds)) as $fid) {
                if ($fid > 0) {
                    $facStmt->execute([$kosId, $fid]);
                }
            }
        }

        $pdo->commit();

        jsonResponse([
            'success' => true,
            'message' => 'Data kos berhasil ditambahkan',
            'data'    => ['id' => $kosId, 'name' => $name],
        ], 201);
    } catch (Throwable $e) {
        $pdo->rollBack();
        jsonResponse([
            'success' => false,
            'message' => 'Gagal menyimpan data kos'
        ], 500);
    }
}

jsonResponse(['success' => false, 'message' => 'Method tidak diizinkan'], 405);
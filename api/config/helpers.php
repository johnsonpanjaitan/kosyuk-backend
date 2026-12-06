<?php
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

function jsonResponse(array $data, int $statusCode = 200): void {
    http_response_code($statusCode);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function getJsonInput(): array {
    $raw = file_get_contents('php://input');
    if ($raw !== false && $raw !== '') {
        $decoded = json_decode($raw, true);
        if (is_array($decoded)) {
            return $decoded;
        }
    }
    return is_array($_POST) ? $_POST : [];
}

function requireMethod(string $method): void {
    if (strtoupper($_SERVER['REQUEST_METHOD'] ?? '') !== strtoupper($method)) {
        jsonResponse([
            'success' => false,
            'message' => 'Method tidak diizinkan'
        ], 405);
    }
}

function requireAuth(array $allowedRoles = []): array {
    if (empty($_SESSION['user'])) {
        jsonResponse([
            'success' => false,
            'message' => 'Silakan login terlebih dahulu'
        ], 401);
    }

    $user = $_SESSION['user'];
    $userRole = strtoupper((string) ($user['role'] ?? ''));

    if (!empty($allowedRoles)) {
        $normalizedRoles = array_map('strtoupper', $allowedRoles);
        if (!in_array($userRole, $normalizedRoles, true)) {
            jsonResponse([
                'success' => false,
                'message' => 'Anda tidak memiliki hak akses untuk fitur ini'
            ], 403);
        }
    }

    return $user;
}
<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/helpers.php';

requireMethod('GET');

if (empty($_SESSION['user']) || empty($_SESSION['user']['id'])) {
    jsonResponse([
        'success' => false,
        'message' => 'Belum login',
        'data'    => ['user' => null],
    ], 401);
}

$userId = (int) $_SESSION['user']['id'];

$stmt = $pdo->prepare('SELECT id, name, email, role, created_at FROM `users` WHERE id = ? LIMIT 1');
$stmt->execute([$userId]);
$user = $stmt->fetch();

if (!$user) {
    $_SESSION = [];
    jsonResponse([
        'success' => false,
        'message' => 'Akun tidak ditemukan',
        'data'    => ['user' => null],
    ], 401);
}

$user['id'] = (int) $user['id'];
$_SESSION['user'] = [
    'id'    => $user['id'],
    'name'  => $user['name'],
    'email' => $user['email'],
    'role'  => $user['role'],
];

jsonResponse([
    'success' => true,
    'message' => 'Sesi aktif',
    'data'    => ['user' => $user],
]);
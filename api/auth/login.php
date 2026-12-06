<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/helpers.php';

requireMethod('POST');

$input = getJsonInput();
$email = strtolower(trim((string) ($input['email'] ?? '')));
$password = (string) ($input['password'] ?? '');

if ($email === '' || $password === '') {
    jsonResponse([
        'success' => false,
        'message' => 'Email dan kata sandi wajib diisi'
    ], 400);
}

$stmt = $pdo->prepare('SELECT id, name, email, password_hash, role FROM `users` WHERE email = ? LIMIT 1');
$stmt->execute([$email]);
$user = $stmt->fetch();

if (!$user || !password_verify($password, (string) $user['password_hash'])) {
    jsonResponse([
        'success' => false,
        'message' => 'Email atau kata sandi salah'
    ], 401);
}

unset($user['password_hash']);
$user['id'] = (int) $user['id'];
$_SESSION['user'] = $user;

jsonResponse([
    'success' => true,
    'message' => 'Login berhasil',
    'data'    => ['user' => $user],
]);
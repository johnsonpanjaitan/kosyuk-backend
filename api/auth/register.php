<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/helpers.php';

requireMethod('POST');

$input = getJsonInput();
$name = trim((string) ($input['name'] ?? ''));
$email = strtolower(trim((string) ($input['email'] ?? '')));
$password = (string) ($input['password'] ?? '');
$role = strtoupper(trim((string) ($input['role'] ?? 'SEEKER')));

if ($name === '' || $email === '' || $password === '') {
    jsonResponse([
        'success' => false,
        'message' => 'Nama, email, dan kata sandi wajib diisi'
    ], 400);
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    jsonResponse([
        'success' => false,
        'message' => 'Format email tidak valid'
    ], 400);
}

if (strlen($password) < 6) {
    jsonResponse([
        'success' => false,
        'message' => 'Kata sandi minimal 6 karakter'
    ], 400);
}

// Batasi role pendaftaran hanya SEEKER atau OWNER (default SEEKER)
if (!in_array($role, ['SEEKER', 'OWNER'], true)) {
    $role = 'SEEKER';
}

$checkStmt = $pdo->prepare('SELECT id FROM `users` WHERE email = ? LIMIT 1');
$checkStmt->execute([$email]);
if ($checkStmt->fetch()) {
    jsonResponse([
        'success' => false,
        'message' => 'Email sudah terdaftar'
    ], 409);
}

$passwordHash = password_hash($password, PASSWORD_DEFAULT);

$insertStmt = $pdo->prepare(
    'INSERT INTO `users` (name, email, password_hash, role, created_at, updated_at)
     VALUES (?, ?, ?, ?, NOW(3), NOW(3))'
);
$insertStmt->execute([$name, $email, $passwordHash, $role]);

$userId = (int) $pdo->lastInsertId();
$user = [
    'id'    => $userId,
    'name'  => $name,
    'email' => $email,
    'role'  => $role,
];

$_SESSION['user'] = $user;

jsonResponse([
    'success' => true,
    'message' => 'Registrasi berhasil',
    'data'    => ['user' => $user],
], 201);
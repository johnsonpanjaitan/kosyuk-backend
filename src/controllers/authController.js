const bcrypt = require('bcryptjs');
const prisma = require('../config/prisma');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { signToken } = require('../utils/token');
const { toPublicUser } = require('../utils/serializers');

// POST /api/auth/register
const register = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new AppError('Email sudah terdaftar', 409);

  // Angka 10 = tingkat "pengacakan". Makin besar makin aman tapi makin lambat.
  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: { name, email, passwordHash, role: role.toUpperCase() },
  });

  res.status(201).json({
    success: true,
    message: 'Akun berhasil dibuat',
    data: { user: toPublicUser(user), token: signToken(user) },
  });
});

// POST /api/auth/login
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await prisma.user.findUnique({ where: { email } });
  const valid = user && (await bcrypt.compare(password, user.passwordHash));

  // Pesan sengaja sama untuk "email salah" dan "password salah",
  // supaya penyerang tidak bisa mengetahui email mana yang terdaftar
  if (!valid) throw new AppError('Email atau kata sandi salah', 401);

  res.json({
    success: true,
    message: 'Login berhasil',
    data: { user: toPublicUser(user), token: signToken(user) },
  });
});

// GET /api/auth/me
const me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: req.user } });
});

module.exports = { register, login, me };
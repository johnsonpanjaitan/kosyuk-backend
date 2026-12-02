const jwt = require('jsonwebtoken');
const prisma = require('../config/prisma');
const AppError = require('../utils/AppError');
const { toPublicUser } = require('../utils/serializers');

// Pastikan request membawa token yang sah. Hasilnya tersimpan di req.user
async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');

    if (scheme !== 'Bearer' || !token) {
      throw new AppError('Token tidak ditemukan. Silakan login terlebih dahulu', 401);
    }

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch (e) {
      throw new AppError(
        e.name === 'TokenExpiredError'
          ? 'Sesi telah berakhir, silakan login kembali'
          : 'Token tidak valid',
        401
      );
    }

    // Ambil data terbaru dari database (kalau akun dihapus atau role berubah, langsung berlaku)
    const user = await prisma.user.findUnique({ where: { id: payload.id } });
    if (!user) throw new AppError('Akun tidak ditemukan', 401);

    req.user = toPublicUser(user);
    next();
  } catch (err) {
    next(err);
  }
}

// Batasi akses berdasarkan role. Contoh: authorize('owner', 'admin')
function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Silakan login terlebih dahulu', 401));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError('Anda tidak memiliki akses ke fitur ini', 403));
    }
    next();
  };
}

module.exports = { authenticate, authorize };
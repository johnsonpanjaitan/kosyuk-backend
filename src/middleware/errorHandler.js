// Dijalankan kalau tidak ada rute yang cocok
function notFound(req, res, next) {
  res.status(404).json({
    success: false,
    message: `Rute ${req.method} ${req.originalUrl} tidak ditemukan`,
  });
}

// Penampung semua error
function errorHandler(err, req, res, next) {
  let status = err.statusCode || 500;
  let message = err.message || 'Terjadi kesalahan';

  if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Format JSON tidak valid';
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    status = 401;
    message = 'Token autentikasi tidak valid atau sudah kedaluwarsa';
  } else if (err.code === 'P2002') {
    status = 409;
    message = 'Data sudah terdaftar';
  } else if (err.code === 'P2025') {
    status = 404;
    message = 'Data yang diminta tidak ditemukan';
  }

  if (status === 500) {
    console.error(err);
    message = 'Terjadi kesalahan pada server';
  }

  res.status(status).json({
    success: false,
    message,
    ...(err.errors && { errors: err.errors }),
  });
}

module.exports = { notFound, errorHandler };
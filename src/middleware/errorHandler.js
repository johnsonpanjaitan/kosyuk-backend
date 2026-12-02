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
  let message = err.message;

  if (err.type === 'entity.parse.failed') {
    // Body JSON dari klien rusak (misalnya koma berlebih)
    status = 400;
    message = 'Format JSON tidak valid';
  } else if (err.code === 'P2002') {
    // Kode error Prisma: melanggar data unik (misalnya email kembar)
    status = 409;
    message = 'Data sudah terdaftar';
  }

  if (status === 500) {
    console.error(err); // detail teknis hanya tampil di terminal
    message = 'Terjadi kesalahan pada server';
  }

  res.status(status).json({
    success: false,
    message,
    ...(err.errors && { errors: err.errors }), // daftar error validasi per field
  });
}

module.exports = { notFound, errorHandler };
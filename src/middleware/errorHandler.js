// Dijalankan kalau tidak ada rute yang cocok dengan alamat yang diminta
function notFound(req, res, next) {
  res.status(404).json({
    success: false,
    message: `Rute ${req.method} ${req.originalUrl} tidak ditemukan`,
  });
}

// Penampung semua error. Express mengenalinya dari 4 parameter (err, req, res, next)
function errorHandler(err, req, res, next) {
  console.error(err);

  const status = err.statusCode || 500;
  res.status(status).json({
    success: false,
    // Untuk error tak terduga, jangan bocorkan detail teknis ke pengguna
    message: status === 500 ? 'Terjadi kesalahan pada server' : err.message,
  });
}

module.exports = { notFound, errorHandler };
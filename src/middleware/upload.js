const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const AppError = require('../utils/AppError');

const uploadDir = path.join(process.cwd(), 'uploads', 'kos');
fs.mkdirSync(uploadDir, { recursive: true });

const allowedMimeTypes = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const randomPart = crypto.randomBytes(8).toString('hex');
    cb(null, `kos-${Date.now()}-${randomPart}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB per file
    files: 5, // Maksimal 5 foto sekaligus per upload
  },
  fileFilter: (req, file, cb) => {
    if (!allowedMimeTypes.has(file.mimetype)) {
      return cb(new AppError('Format file harus berupa gambar JPG, PNG, atau WEBP', 400));
    }
    cb(null, true);
  },
});

// Wrapper agar error dari Multer diteruskan ke errorHandler sebagai status 400
function uploadKosPhotos(req, res, next) {
  upload.array('photos', 5)(req, res, (err) => {
    if (!err) return next();

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new AppError('Ukuran setiap foto maksimal 5 MB', 400));
      }
      if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
        return next(
          new AppError('Maksimal 5 foto sekaligus menggunakan field "photos"', 400)
        );
      }
      return next(new AppError(`Gagal mengunggah file: ${err.message}`, 400));
    }

    next(err);
  });
}

module.exports = { uploadKosPhotos };
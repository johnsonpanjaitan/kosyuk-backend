const AppError = require('../utils/AppError');

// Memeriksa req.body dengan skema Zod sebelum masuk ke controller
function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body ?? {});

    if (!result.success) {
      const err = new AppError('Data yang dikirim tidak valid', 422);
      err.errors = result.error.issues.map((i) => ({
        field: i.path.join('.'),
        message: i.message,
      }));
      return next(err);
    }

    req.body = result.data; // data yang sudah dibersihkan (trim, huruf kecil, dll.)
    next();
  };
}

module.exports = validate;
const AppError = require('../utils/AppError');

// Memeriksa req.body atau req.query dengan skema Zod sebelum masuk ke controller
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const rawInput = source === 'query' ? req.query : (req.body ?? {});
    const result = schema.safeParse(rawInput);

    if (!result.success) {
      const err = new AppError('Data yang dikirim tidak valid', 422);
      err.errors = result.error.issues.map((i) => ({
        field: i.path.join('.'),
        message: i.message,
      }));
      return next(err);
    }

    if (source === 'query') {
      req.validatedQuery = result.data;
    } else {
      req.body = result.data;
    }

    next();
  };
}

module.exports = validate;
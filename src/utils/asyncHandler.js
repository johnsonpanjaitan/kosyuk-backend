// Membungkus fungsi async supaya error otomatis diteruskan ke errorHandler
// (tanpa perlu menulis try/catch di setiap controller)
module.exports = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
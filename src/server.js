// dotenv HARUS dipanggil paling awal, sebelum file lain membaca process.env
require('dotenv').config();

const app = require('./app');

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server Kosyuk berjalan di http://localhost:${PORT}`);
});
const express = require('express');
const router = express.Router();

// Cek apakah server hidup
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Server Kosyuk berjalan dengan baik',
    time: new Date().toISOString(),
  });
});

// Rute lain (auth, kos, favorit, dst.) akan ditambahkan di sini pada tahap berikutnya

module.exports = router;
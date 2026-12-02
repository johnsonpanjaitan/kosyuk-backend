const express = require('express');
const prisma = require('../config/prisma');

const router = express.Router();

// Cek apakah server hidup
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Server Kosyuk berjalan dengan baik',
    time: new Date().toISOString(),
  });
});

// Cek apakah server bisa terhubung ke database
router.get('/health/db', async (req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    const [cities, facilities] = await Promise.all([
      prisma.city.count(),
      prisma.facility.count(),
    ]);
    res.json({
      success: true,
      message: 'Database terhubung',
      data: { cities, facilities },
    });
  } catch (err) {
    next(err);
  }
});

// Rute lain (auth, kos, favorit, dst.) ditambahkan di sini pada tahap berikutnya

module.exports = router;
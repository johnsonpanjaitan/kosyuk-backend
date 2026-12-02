const express = require('express');
const prisma = require('../config/prisma');
const { authenticate, authorize } = require('../middleware/auth');
const authRoutes = require('./authRoutes');

const router = express.Router();

router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Server Kosyuk berjalan dengan baik',
    time: new Date().toISOString(),
  });
});

router.get('/health/db', async (req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    const [cities, facilities] = await Promise.all([
      prisma.city.count(),
      prisma.facility.count(),
    ]);
    res.json({ success: true, message: 'Database terhubung', data: { cities, facilities } });
  } catch (err) {
    next(err);
  }
});

router.use('/auth', authRoutes);

// ===== RUTE SEMENTARA UNTUK UJI OTORISASI (hapus di Tahap 4) =====
router.get('/test/owner-only', authenticate, authorize('owner'), (req, res) => {
  res.json({ success: true, message: `Halo ${req.user.name}, kamu owner` });
});
router.get('/test/admin-only', authenticate, authorize('admin'), (req, res) => {
  res.json({ success: true, message: `Halo ${req.user.name}, kamu admin` });
});
// ==================================================================

module.exports = router;
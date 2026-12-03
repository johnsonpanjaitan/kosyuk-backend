const express = require('express');
const prisma = require('../config/prisma');
const authRoutes = require('./authRoutes');
const kosRoutes = require('./kosRoutes');
const favoriteRoutes = require('./favoriteRoutes');
const surveyRoutes = require('./surveyRoutes');
const reviewRoutes = require('./reviewRoutes');
const bookingRoutes = require('./bookingRoutes');
const paymentRoutes = require('./paymentRoutes');
const { listCities, listFacilities } = require('../controllers/kosController');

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

router.get('/cities', listCities);
router.get('/facilities', listFacilities);

router.use('/auth', authRoutes);
router.use('/kos', kosRoutes);
router.use('/favorites', favoriteRoutes);
router.use('/surveys', surveyRoutes);
router.use('/reviews', reviewRoutes);
router.use('/bookings', bookingRoutes);
router.use('/payments', paymentRoutes);

module.exports = router;
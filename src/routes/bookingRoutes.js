const express = require('express');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { createBookingSchema } = require('../validators/transactionValidator');
const {
  createBooking,
  listMyBookings,
  listIncomingBookings,
  getBookingDetail,
  cancelBooking,
} = require('../controllers/bookingController');

const router = express.Router();

router.post(
  '/',
  authenticate,
  authorize('seeker'),
  validate(createBookingSchema),
  createBooking
);

router.get(
  '/my',
  authenticate,
  authorize('seeker'),
  listMyBookings
);

router.get(
  '/incoming',
  authenticate,
  authorize('owner', 'admin'),
  listIncomingBookings
);

router.get(
  '/:id',
  authenticate,
  getBookingDetail
);

router.patch(
  '/:id/cancel',
  authenticate,
  authorize('seeker', 'owner', 'admin'),
  cancelBooking
);

module.exports = router;
const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const {
  listPaymentHistory,
  getPaymentByBooking,
  confirmManualPayment,
} = require('../controllers/paymentController');

const router = express.Router();

router.get(
  '/history',
  authenticate,
  listPaymentHistory
);

router.get(
  '/booking/:bookingId',
  authenticate,
  getPaymentByBooking
);

router.patch(
  '/booking/:bookingId/confirm',
  authenticate,
  authorize('owner', 'admin'),
  confirmManualPayment
);

module.exports = router;
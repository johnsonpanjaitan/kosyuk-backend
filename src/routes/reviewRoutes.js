const express = require('express');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const {
  createReviewSchema,
  updateReviewSchema,
} = require('../validators/transactionValidator');
const {
  listReviewsByKos,
  createReview,
  updateReview,
  deleteReview,
} = require('../controllers/reviewController');

const router = express.Router();

router.get('/kos/:kosId', listReviewsByKos);

router.post(
  '/',
  authenticate,
  authorize('seeker'),
  validate(createReviewSchema),
  createReview
);

router.patch(
  '/:id',
  authenticate,
  authorize('seeker', 'admin'),
  validate(updateReviewSchema),
  updateReview
);

router.delete(
  '/:id',
  authenticate,
  authorize('seeker', 'admin'),
  deleteReview
);

module.exports = router;
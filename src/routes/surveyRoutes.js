const express = require('express');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const {
  createSurveySchema,
  updateSurveyStatusSchema,
} = require('../validators/engagementValidator');
const {
  createSurvey,
  listMySurveys,
  listIncomingSurveys,
  updateSurveyStatus,
} = require('../controllers/surveyController');

const router = express.Router();

router.post(
  '/',
  authenticate,
  authorize('seeker'),
  validate(createSurveySchema),
  createSurvey
);

router.get(
  '/my',
  authenticate,
  authorize('seeker'),
  listMySurveys
);

router.get(
  '/incoming',
  authenticate,
  authorize('owner', 'admin'),
  listIncomingSurveys
);

router.patch(
  '/:id/status',
  authenticate,
  authorize('owner', 'admin'),
  validate(updateSurveyStatusSchema),
  updateSurveyStatus
);

module.exports = router;
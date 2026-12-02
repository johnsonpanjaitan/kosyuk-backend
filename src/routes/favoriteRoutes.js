const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const {
  listFavorites,
  addFavorite,
  removeFavorite,
} = require('../controllers/favoriteController');

const router = express.Router();

router.use(authenticate, authorize('seeker'));

router.get('/', listFavorites);
router.post('/:kosId', addFavorite);
router.delete('/:kosId', removeFavorite);

module.exports = router;
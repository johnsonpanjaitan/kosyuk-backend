const express = require('express');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { uploadKosPhotos } = require('../middleware/upload');
const {
  createKosSchema,
  updateKosSchema,
  createRoomSchema,
  updateRoomStatusSchema,
  listKosQuerySchema,
} = require('../validators/kosValidator');
const {
  listKos,
  listMyKos,
  getKosDetail,
  createKos,
  updateKos,
  deleteKos,
  addRoom,
  updateRoomStatus,
  deleteRoom,
  uploadPhotos,
  setCoverPhoto,
  deletePhoto,
} = require('../controllers/kosController');

const router = express.Router();

// Rute khusus owner yang sedang login (harus di atas /:id)
router.get('/my', authenticate, authorize('owner', 'admin'), listMyKos);

// Rute publik (mendukung pencarian, filter, sort, dan pagination)
router.get('/', validate(listKosQuerySchema, 'query'), listKos);
router.get('/:id', getKosDetail);

// Rute pengelolaan kos (owner / admin)
router.post(
  '/',
  authenticate,
  authorize('owner', 'admin'),
  validate(createKosSchema),
  createKos
);

router.patch(
  '/:id',
  authenticate,
  authorize('owner', 'admin'),
  validate(updateKosSchema),
  updateKos
);

router.delete(
  '/:id',
  authenticate,
  authorize('owner', 'admin'),
  deleteKos
);

// Rute pengelolaan kamar per kos
router.post(
  '/:id/rooms',
  authenticate,
  authorize('owner', 'admin'),
  validate(createRoomSchema),
  addRoom
);

router.patch(
  '/:id/rooms/:roomId',
  authenticate,
  authorize('owner', 'admin'),
  validate(updateRoomStatusSchema),
  updateRoomStatus
);

router.delete(
  '/:id/rooms/:roomId',
  authenticate,
  authorize('owner', 'admin'),
  deleteRoom
);

// Rute pengelolaan foto kos
router.post(
  '/:id/photos',
  authenticate,
  authorize('owner', 'admin'),
  uploadKosPhotos,
  uploadPhotos
);

router.patch(
  '/:id/photos/:photoId/cover',
  authenticate,
  authorize('owner', 'admin'),
  setCoverPhoto
);

router.delete(
  '/:id/photos/:photoId',
  authenticate,
  authorize('owner', 'admin'),
  deletePhoto
);

module.exports = router;
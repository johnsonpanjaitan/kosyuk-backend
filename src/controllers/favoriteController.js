const prisma = require('../config/prisma');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { toPublicKos } = require('../utils/serializers');

const kosDetailInclude = {
  owner: { select: { id: true, name: true } },
  city: true,
  facilities: { include: { facility: true } },
  photos: true,
  rooms: { orderBy: { roomNumber: 'asc' } },
  reviews: { select: { rating: true } },
};

function parsePositiveId(rawId, label = 'ID') {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(`${label} tidak valid`, 400);
  }
  return id;
}

// GET /api/favorites
const listFavorites = asyncHandler(async (req, res) => {
  const favorites = await prisma.favorite.findMany({
    where: { userId: req.user.id },
    orderBy: { createdAt: 'desc' },
    include: {
      kos: { include: kosDetailInclude },
    },
  });

  res.json({
    success: true,
    data: favorites.map((fav) => ({
      userId: fav.userId,
      kosId: fav.kosId,
      createdAt: fav.createdAt,
      kos: toPublicKos(fav.kos),
    })),
  });
});

// POST /api/favorites/:kosId
const addFavorite = asyncHandler(async (req, res) => {
  const kosId = parsePositiveId(req.params.kosId, 'ID kos');

  const kos = await prisma.kos.findUnique({ where: { id: kosId } });
  if (!kos) {
    throw new AppError('Data kos tidak ditemukan', 404);
  }

  const existing = await prisma.favorite.findUnique({
    where: {
      userId_kosId: {
        userId: req.user.id,
        kosId,
      },
    },
  });

  if (existing) {
    throw new AppError('Kos sudah ada di daftar favorit Anda', 409);
  }

  const created = await prisma.favorite.create({
    data: {
      userId: req.user.id,
      kosId,
    },
    include: {
      kos: { include: kosDetailInclude },
    },
  });

  res.status(201).json({
    success: true,
    message: 'Kos ditambahkan ke favorit',
    data: {
      userId: created.userId,
      kosId: created.kosId,
      createdAt: created.createdAt,
      kos: toPublicKos(created.kos),
    },
  });
});

// DELETE /api/favorites/:kosId
const removeFavorite = asyncHandler(async (req, res) => {
  const kosId = parsePositiveId(req.params.kosId, 'ID kos');

  const existing = await prisma.favorite.findUnique({
    where: {
      userId_kosId: {
        userId: req.user.id,
        kosId,
      },
    },
  });

  if (!existing) {
    throw new AppError('Kos tidak ditemukan di daftar favorit Anda', 404);
  }

  await prisma.favorite.delete({
    where: {
      userId_kosId: {
        userId: req.user.id,
        kosId,
      },
    },
  });

  res.json({
    success: true,
    message: 'Kos dihapus dari daftar favorit',
  });
});

module.exports = {
  listFavorites,
  addFavorite,
  removeFavorite,
};
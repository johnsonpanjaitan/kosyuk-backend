const prisma = require('../config/prisma');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

function parsePositiveId(rawId, label = 'ID') {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(`${label} tidak valid`, 400);
  }
  return id;
}

const reviewInclude = {
  user: {
    select: {
      id: true,
      name: true,
    },
  },
  kos: {
    select: {
      id: true,
      name: true,
    },
  },
};

// GET /api/reviews/kos/:kosId (publik)
const listReviewsByKos = asyncHandler(async (req, res) => {
  const kosId = parsePositiveId(req.params.kosId, 'ID kos');

  const kos = await prisma.kos.findUnique({ where: { id: kosId } });
  if (!kos) {
    throw new AppError('Data kos tidak ditemukan', 404);
  }

  const reviews = await prisma.review.findMany({
    where: { kosId },
    orderBy: { createdAt: 'desc' },
    include: reviewInclude,
  });

  const reviewCount = reviews.length;
  const averageRating =
    reviewCount > 0
      ? Number(
          (reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount).toFixed(1)
        )
      : 0;

  res.json({
    success: true,
    data: reviews,
    meta: {
      kosId,
      reviewCount,
      averageRating,
    },
  });
});

// POST /api/reviews (seeker)
const createReview = asyncHandler(async (req, res) => {
  const { kosId, rating, comment } = req.body;

  const kos = await prisma.kos.findUnique({ where: { id: kosId } });
  if (!kos) {
    throw new AppError('Data kos tidak ditemukan', 404);
  }

  if (kos.ownerId === req.user.id) {
    throw new AppError('Pemilik kos tidak dapat mengulas kos milik sendiri', 400);
  }

  const existing = await prisma.review.findUnique({
    where: {
      kosId_userId: {
        kosId,
        userId: req.user.id,
      },
    },
  });

  if (existing) {
    throw new AppError('Anda sudah memberikan ulasan untuk kos ini', 409);
  }

  const created = await prisma.review.create({
    data: {
      kosId,
      userId: req.user.id,
      rating,
      comment: comment || null,
    },
    include: reviewInclude,
  });

  res.status(201).json({
    success: true,
    message: 'Ulasan berhasil dikirim',
    data: created,
  });
});

// PATCH /api/reviews/:id (pemilik ulasan atau admin)
const updateReview = asyncHandler(async (req, res) => {
  const reviewId = parsePositiveId(req.params.id, 'ID ulasan');
  const { rating, comment } = req.body;

  const existing = await prisma.review.findUnique({
    where: { id: reviewId },
  });

  if (!existing) {
    throw new AppError('Ulasan tidak ditemukan', 404);
  }

  if (req.user.role !== 'admin' && existing.userId !== req.user.id) {
    throw new AppError('Anda hanya dapat mengubah ulasan milik Anda sendiri', 403);
  }

  const updated = await prisma.review.update({
    where: { id: existing.id },
    data: {
      ...(rating !== undefined && { rating }),
      ...(comment !== undefined && { comment: comment || null }),
    },
    include: reviewInclude,
  });

  res.json({
    success: true,
    message: 'Ulasan berhasil diperbarui',
    data: updated,
  });
});

// DELETE /api/reviews/:id (pemilik ulasan atau admin)
const deleteReview = asyncHandler(async (req, res) => {
  const reviewId = parsePositiveId(req.params.id, 'ID ulasan');

  const existing = await prisma.review.findUnique({
    where: { id: reviewId },
  });

  if (!existing) {
    throw new AppError('Ulasan tidak ditemukan', 404);
  }

  if (req.user.role !== 'admin' && existing.userId !== req.user.id) {
    throw new AppError('Anda hanya dapat menghapus ulasan milik Anda sendiri', 403);
  }

  await prisma.review.delete({
    where: { id: existing.id },
  });

  res.json({
    success: true,
    message: 'Ulasan berhasil dihapus',
  });
});

module.exports = {
  listReviewsByKos,
  createReview,
  updateReview,
  deleteReview,
};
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

// GET /api/payments/booking/:bookingId (seeker, owner kos terkait, atau admin)
const getPaymentByBooking = asyncHandler(async (req, res) => {
  const bookingId = parsePositiveId(req.params.bookingId, 'ID booking');

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      payment: true,
      room: { include: { kos: true } },
    },
  });

  if (!booking) {
    throw new AppError('Data booking tidak ditemukan', 404);
  }

  const isSeeker = booking.seekerId === req.user.id;
  const isOwner = booking.room?.kos?.ownerId === req.user.id;
  const isAdmin = req.user.role === 'admin';

  if (!isSeeker && !isOwner && !isAdmin) {
    throw new AppError('Anda tidak memiliki akses ke informasi pembayaran ini', 403);
  }

  if (!booking.payment) {
    throw new AppError('Tagihan pembayaran belum tersedia', 404);
  }

  res.json({
    success: true,
    data: {
      ...booking.payment,
      status: booking.payment.status.toLowerCase(),
      bookingStatus: booking.status.toLowerCase(),
      roomStatus: booking.room.status.toLowerCase(),
    },
  });
});

// PATCH /api/payments/booking/:bookingId/confirm (owner pemilik kos atau admin)
const confirmManualPayment = asyncHandler(async (req, res) => {
  const bookingId = parsePositiveId(req.params.bookingId, 'ID booking');
  const method =
    typeof req.body?.method === 'string' && req.body.method.trim()
      ? req.body.method.trim()
      : 'manual_whatsapp';

  const result = await prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: {
        payment: true,
        room: { include: { kos: true } },
      },
    });

    if (!booking) {
      throw new AppError('Data booking tidak ditemukan', 404);
    }

    const isOwner = booking.room?.kos?.ownerId === req.user.id;
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      throw new AppError(
        'Anda hanya dapat mengonfirmasi pembayaran untuk kos milik Anda sendiri',
        403
      );
    }

    if (booking.status === 'PAID' || booking.payment?.status === 'PAID') {
      throw new AppError('Pembayaran untuk booking ini sudah dikonfirmasi lunas', 409);
    }

    if (booking.status !== 'PENDING_PAYMENT') {
      throw new AppError(
        `Booking berstatus ${booking.status.toLowerCase()} tidak dapat dikonfirmasi pembayarannya`,
        400
      );
    }

    const paidAt = new Date();

    const payment = booking.payment
      ? await tx.payment.update({
          where: { id: booking.payment.id },
          data: {
            status: 'PAID',
            method,
            paidAt,
          },
        })
      : await tx.payment.create({
          data: {
            bookingId: booking.id,
            orderId: `MANUAL-${booking.id}-${Date.now()}`,
            amount: booking.totalPrice,
            status: 'PAID',
            method,
            paidAt,
          },
        });

    const updatedBooking = await tx.booking.update({
      where: { id: booking.id },
      data: { status: 'PAID' },
    });

    const updatedRoom = await tx.room.update({
      where: { id: booking.roomId },
      data: { status: 'OCCUPIED' },
    });

    return {
      payment,
      booking: updatedBooking,
      room: updatedRoom,
    };
  });

  res.json({
    success: true,
    message: 'Pembayaran dikonfirmasi lunas dan status kamar diperbarui menjadi terisi',
    data: {
      bookingId: result.booking.id,
      bookingStatus: result.booking.status.toLowerCase(),
      roomId: result.room.id,
      roomStatus: result.room.status.toLowerCase(),
      payment: {
        ...result.payment,
        status: result.payment.status.toLowerCase(),
      },
    },
  });
});

module.exports = {
  getPaymentByBooking,
  confirmManualPayment,
};
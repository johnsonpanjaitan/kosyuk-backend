const prisma = require('../config/prisma');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const ALLOWED_PAYMENT_STATUSES = ['PENDING', 'PAID', 'FAILED', 'EXPIRED'];

function parsePositiveId(rawId, label = 'ID') {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(`${label} tidak valid`, 400);
  }
  return id;
}

function formatTransactionItem(payment) {
  return {
    id: payment.id,
    orderId: payment.orderId,
    amount: payment.amount,
    status: payment.status.toLowerCase(),
    method: payment.method,
    paidAt: payment.paidAt,
    createdAt: payment.createdAt,
    updatedAt: payment.updatedAt,
    booking: payment.booking
      ? {
          id: payment.booking.id,
          startDate: payment.booking.startDate,
          durationMonths: payment.booking.durationMonths,
          totalPrice: payment.booking.totalPrice,
          status: payment.booking.status.toLowerCase(),
          seeker: payment.booking.seeker,
          room: payment.booking.room
            ? {
                id: payment.booking.room.id,
                roomNumber: payment.booking.room.roomNumber,
                status: payment.booking.room.status.toLowerCase(),
                kos: payment.booking.room.kos,
              }
            : null,
        }
      : null,
  };
}

// GET /api/payments/history?status=paid (seeker, owner, atau admin)
const listPaymentHistory = asyncHandler(async (req, res) => {
  let statusFilter;
  if (req.query?.status) {
    const normalized = String(req.query.status).trim().toUpperCase();
    if (!ALLOWED_PAYMENT_STATUSES.includes(normalized)) {
      throw new AppError(
        'Filter status tidak valid (gunakan pending, paid, failed, atau expired)',
        400
      );
    }
    statusFilter = normalized;
  }

  let roleWhere = {};
  if (req.user.role === 'seeker') {
    roleWhere = { booking: { is: { seekerId: req.user.id } } };
  } else if (req.user.role === 'owner') {
    roleWhere = {
      booking: {
        is: {
          room: {
            is: {
              kos: {
                is: { ownerId: req.user.id },
              },
            },
          },
        },
      },
    };
  }

  const where = {
    ...roleWhere,
    ...(statusFilter && { status: statusFilter }),
  };

  const payments = await prisma.payment.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      booking: {
        include: {
          seeker: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          room: {
            select: {
              id: true,
              roomNumber: true,
              status: true,
              kos: {
                select: {
                  id: true,
                  name: true,
                  address: true,
                  ownerId: true,
                },
              },
            },
          },
        },
      },
    },
  });

  const paidTransactions = payments.filter((item) => item.status === 'PAID');
  const totalPaidAmount = paidTransactions.reduce((sum, item) => sum + item.amount, 0);

  res.json({
    success: true,
    data: payments.map(formatTransactionItem),
    summary: {
      totalTransactions: payments.length,
      paidCount: paidTransactions.length,
      totalPaidAmount,
    },
  });
});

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
  listPaymentHistory,
  getPaymentByBooking,
  confirmManualPayment,
};
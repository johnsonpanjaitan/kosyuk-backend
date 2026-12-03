const crypto = require('crypto');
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

const bookingInclude = {
  room: {
    include: {
      kos: {
        select: {
          id: true,
          ownerId: true,
          name: true,
          address: true,
          price: true,
          type: true,
          city: true,
        },
      },
    },
  },
  seeker: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
  payment: true,
};

function formatBooking(booking) {
  return {
    id: booking.id,
    roomId: booking.roomId,
    seekerId: booking.seekerId,
    startDate: booking.startDate,
    durationMonths: booking.durationMonths,
    totalPrice: booking.totalPrice,
    status: booking.status.toLowerCase(), // pending_payment | paid | cancelled | expired
    createdAt: booking.createdAt,
    room: booking.room
      ? {
          id: booking.room.id,
          roomNumber: booking.room.roomNumber,
          status: booking.room.status.toLowerCase(),
          kos: booking.room.kos
            ? {
                ...booking.room.kos,
                type: booking.room.kos.type.toLowerCase(),
              }
            : undefined,
        }
      : undefined,
    seeker: booking.seeker,
    payment: booking.payment
      ? {
          ...booking.payment,
          status: booking.payment.status.toLowerCase(),
        }
      : null,
  };
}

// POST /api/bookings (seeker)
const createBooking = asyncHandler(async (req, res) => {
  const { roomId, startDate, durationMonths } = req.body;

  const createdBooking = await prisma.$transaction(async (tx) => {
    const room = await tx.room.findUnique({
      where: { id: roomId },
      include: { kos: true },
    });

    if (!room) {
      throw new AppError('Kamar tidak ditemukan', 404);
    }

    if (room.kos.ownerId === req.user.id) {
      throw new AppError('Pemilik kos tidak dapat memesan kamar di kos milik sendiri', 400);
    }

    if (room.status !== 'AVAILABLE') {
      throw new AppError('Kamar sedang tidak tersedia (OCCUPIED)', 409);
    }

    const activeBooking = await tx.booking.findFirst({
      where: {
        roomId: room.id,
        status: { in: ['PENDING_PAYMENT', 'PAID'] },
      },
    });

    if (activeBooking) {
      throw new AppError('Kamar ini sudah memiliki pemesanan aktif', 409);
    }

    const totalPrice = room.kos.price * durationMonths;
    const orderId = `KOSYUK-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    return tx.booking.create({
      data: {
        roomId: room.id,
        seekerId: req.user.id,
        startDate,
        durationMonths,
        totalPrice,
        status: 'PENDING_PAYMENT',
        payment: {
          create: {
            orderId,
            amount: totalPrice,
            status: 'PENDING',
          },
        },
      },
      include: bookingInclude,
    });
  });

  res.status(201).json({
    success: true,
    message: 'Pemesanan kamar berhasil dibuat, silakan selesaikan pembayaran',
    data: formatBooking(createdBooking),
  });
});

// GET /api/bookings/my (seeker)
const listMyBookings = asyncHandler(async (req, res) => {
  const bookings = await prisma.booking.findMany({
    where: { seekerId: req.user.id },
    orderBy: { createdAt: 'desc' },
    include: bookingInclude,
  });

  res.json({
    success: true,
    data: bookings.map(formatBooking),
  });
});

// GET /api/bookings/incoming (owner melihat booking untuk kos miliknya)
const listIncomingBookings = asyncHandler(async (req, res) => {
  const bookings = await prisma.booking.findMany({
    where:
      req.user.role === 'admin'
        ? undefined
        : {
            room: {
              is: {
                kos: {
                  is: { ownerId: req.user.id },
                },
              },
            },
          },
    orderBy: { createdAt: 'desc' },
    include: bookingInclude,
  });

  res.json({
    success: true,
    data: bookings.map(formatBooking),
  });
});

// GET /api/bookings/:id (pemilik booking, pemilik kos, atau admin)
const getBookingDetail = asyncHandler(async (req, res) => {
  const bookingId = parsePositiveId(req.params.id, 'ID booking');

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: bookingInclude,
  });

  if (!booking) {
    throw new AppError('Data booking tidak ditemukan', 404);
  }

  const isSeekerOwner = booking.seekerId === req.user.id;
  const isKosOwner = booking.room?.kos?.ownerId === req.user.id;
  const isAdmin = req.user.role === 'admin';

  if (!isSeekerOwner && !isKosOwner && !isAdmin) {
    throw new AppError('Anda tidak memiliki akses ke data booking ini', 403);
  }

  res.json({
    success: true,
    data: formatBooking(booking),
  });
});

// PATCH /api/bookings/:id/cancel (seeker pemilik booking, owner pemilik kos, atau admin)
const cancelBooking = asyncHandler(async (req, res) => {
  const bookingId = parsePositiveId(req.params.id, 'ID booking');
  const reason =
    typeof req.body?.reason === 'string' && req.body.reason.trim()
      ? req.body.reason.trim()
      : null;

  const updated = await prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: {
        payment: true,
        room: {
          include: {
            kos: { select: { id: true, ownerId: true } },
          },
        },
      },
    });

    if (!booking) {
      throw new AppError('Data booking tidak ditemukan', 404);
    }

    const isSeekerOwner = booking.seekerId === req.user.id;
    const isKosOwner = booking.room?.kos?.ownerId === req.user.id;
    const isAdmin = req.user.role === 'admin';

    if (!isSeekerOwner && !isKosOwner && !isAdmin) {
      throw new AppError('Anda tidak memiliki akses untuk membatalkan booking ini', 403);
    }

    if (booking.status === 'CANCELLED' || booking.status === 'EXPIRED') {
      throw new AppError(
        `Booking sudah berstatus ${booking.status.toLowerCase()}`,
        400
      );
    }

    // Seeker hanya boleh membatalkan sebelum pembayaran lunas
    if (isSeekerOwner && !isKosOwner && !isAdmin && booking.status !== 'PENDING_PAYMENT') {
      throw new AppError(
        'Booking yang sudah dibayar hanya dapat dibatalkan oleh pemilik kos atau admin',
        400
      );
    }

    const wasPaid = booking.status === 'PAID';

    if (booking.payment) {
      if (booking.payment.status === 'PENDING') {
        await tx.payment.update({
          where: { id: booking.payment.id },
          data: { status: 'EXPIRED' },
        });
      } else if (booking.payment.status === 'PAID' && wasPaid) {
        await tx.payment.update({
          where: { id: booking.payment.id },
          data: { status: 'FAILED' },
        });
      }
    }

    if (wasPaid) {
      await tx.room.update({
        where: { id: booking.roomId },
        data: { status: 'AVAILABLE' },
      });
    }

    return tx.booking.update({
      where: { id: booking.id },
      data: { status: 'CANCELLED' },
      include: bookingInclude,
    });
  });

  res.json({
    success: true,
    message: 'Pemesanan berhasil dibatalkan',
    ...(reason && { reason }),
    data: formatBooking(updated),
  });
});

module.exports = {
  createBooking,
  listMyBookings,
  listIncomingBookings,
  getBookingDetail,
  cancelBooking,
};

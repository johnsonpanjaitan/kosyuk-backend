const prisma = require('../config/prisma');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { toPublicKos, toPublicRoom } = require('../utils/serializers');

const kosInclude = {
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

async function findKosOrThrow(rawId) {
  const id = parsePositiveId(rawId, 'ID kos');
  const kos = await prisma.kos.findUnique({
    where: { id },
    include: kosInclude,
  });
  if (!kos) throw new AppError('Data kos tidak ditemukan', 404);
  return kos;
}

function ensureKosAccess(kos, user) {
  if (user.role === 'admin') return;
  if (kos.ownerId !== user.id) {
    throw new AppError('Anda hanya dapat mengelola kos milik Anda sendiri', 403);
  }
}

async function validateCityAndFacilities(cityId, facilityIds) {
  if (cityId !== undefined) {
    const city = await prisma.city.findUnique({ where: { id: cityId } });
    if (!city) throw new AppError('Kota tidak ditemukan', 404);
  }

  if (facilityIds !== undefined && facilityIds.length > 0) {
    const uniqueIds = [...new Set(facilityIds)];
    const count = await prisma.facility.count({
      where: { id: { in: uniqueIds } },
    });
    if (count !== uniqueIds.length) {
      throw new AppError('Terdapat ID fasilitas yang tidak ditemukan', 404);
    }
  }
}

// GET /api/cities
const listCities = asyncHandler(async (req, res) => {
  const cities = await prisma.city.findMany({
    orderBy: { name: 'asc' },
  });
  res.json({ success: true, data: cities });
});

// GET /api/facilities
const listFacilities = asyncHandler(async (req, res) => {
  const facilities = await prisma.facility.findMany({
    orderBy: { id: 'asc' },
  });
  res.json({ success: true, data: facilities });
});

// GET /api/kos (pencarian, filter, sort, pagination)
const listKos = asyncHandler(async (req, res) => {
  const {
    q,
    cityId,
    city,
    type,
    minPrice,
    maxPrice,
    facilities,
    onlyAvailable,
    sort = 'newest',
    page = 1,
    limit = 10,
  } = req.validatedQuery || req.query;

  const andConditions = [];

  if (q) {
    andConditions.push({
      OR: [
        { name: { contains: q } },
        { address: { contains: q } },
        { description: { contains: q } },
        { city: { is: { name: { contains: q } } } },
      ],
    });
  }

  if (cityId !== undefined) {
    andConditions.push({ cityId: Number(cityId) });
  }

  if (city) {
    andConditions.push({
      city: { is: { name: { contains: city } } },
    });
  }

  if (type) {
    andConditions.push({ type });
  }

  if (minPrice !== undefined || maxPrice !== undefined) {
    andConditions.push({
      price: {
        ...(minPrice !== undefined && { gte: Number(minPrice) }),
        ...(maxPrice !== undefined && { lte: Number(maxPrice) }),
      },
    });
  }

  if (Array.isArray(facilities) && facilities.length > 0) {
    const uniqueFacilityIds = [...new Set(facilities.map(Number))];
    for (const facilityId of uniqueFacilityIds) {
      andConditions.push({
        facilities: {
          some: { facilityId },
        },
      });
    }
  }

  if (onlyAvailable === true) {
    andConditions.push({
      rooms: {
        some: { status: 'AVAILABLE' },
      },
    });
  }

  const where = andConditions.length > 0 ? { AND: andConditions } : {};

  let orderBy = { createdAt: 'desc' };
  if (sort === 'price_asc') {
    orderBy = { price: 'asc' };
  } else if (sort === 'price_desc') {
    orderBy = { price: 'desc' };
  }

  const numericPage = Number(page) || 1;
  const numericLimit = Number(limit) || 10;
  const skip = (numericPage - 1) * numericLimit;

  const [totalItems, kosList] = await Promise.all([
    prisma.kos.count({ where }),
    prisma.kos.findMany({
      where,
      orderBy,
      skip,
      take: numericLimit,
      include: kosInclude,
    }),
  ]);

  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / numericLimit);

  res.json({
    success: true,
    data: kosList.map(toPublicKos),
    meta: {
      page: numericPage,
      limit: numericLimit,
      totalItems,
      totalPages,
    },
  });
});

// GET /api/kos/my
const listMyKos = asyncHandler(async (req, res) => {
  const kosList = await prisma.kos.findMany({
    where: { ownerId: req.user.id },
    orderBy: { createdAt: 'desc' },
    include: kosInclude,
  });
  res.json({
    success: true,
    data: kosList.map(toPublicKos),
  });
});

// GET /api/kos/:id
const getKosDetail = asyncHandler(async (req, res) => {
  const kos = await findKosOrThrow(req.params.id);
  res.json({
    success: true,
    data: toPublicKos(kos),
  });
});

// POST /api/kos
const createKos = asyncHandler(async (req, res) => {
  const { cityId, name, type, price, address, description, facilityIds } = req.body;
  await validateCityAndFacilities(cityId, facilityIds);

  const uniqueFacilityIds = [...new Set(facilityIds)];

  const created = await prisma.kos.create({
    data: {
      ownerId: req.user.id,
      cityId,
      name,
      type,
      price,
      address,
      description,
      ...(uniqueFacilityIds.length > 0 && {
        facilities: {
          create: uniqueFacilityIds.map((facilityId) => ({ facilityId })),
        },
      }),
    },
    include: kosInclude,
  });

  res.status(201).json({
    success: true,
    message: 'Kos berhasil dibuat',
    data: toPublicKos(created),
  });
});

// PATCH /api/kos/:id
const updateKos = asyncHandler(async (req, res) => {
  const existing = await findKosOrThrow(req.params.id);
  ensureKosAccess(existing, req.user);

  const { cityId, name, type, price, address, description, facilityIds } = req.body;
  await validateCityAndFacilities(cityId, facilityIds);

  const updated = await prisma.$transaction(async (tx) => {
    if (facilityIds !== undefined) {
      const uniqueFacilityIds = [...new Set(facilityIds)];
      await tx.kosFacility.deleteMany({ where: { kosId: existing.id } });
      if (uniqueFacilityIds.length > 0) {
        await tx.kosFacility.createMany({
          data: uniqueFacilityIds.map((facilityId) => ({
            kosId: existing.id,
            facilityId,
          })),
        });
      }
    }

    return tx.kos.update({
      where: { id: existing.id },
      data: {
        ...(cityId !== undefined && { cityId }),
        ...(name !== undefined && { name }),
        ...(type !== undefined && { type }),
        ...(price !== undefined && { price }),
        ...(address !== undefined && { address }),
        ...(description !== undefined && { description }),
      },
      include: kosInclude,
    });
  });

  res.json({
    success: true,
    message: 'Data kos berhasil diperbarui',
    data: toPublicKos(updated),
  });
});

// DELETE /api/kos/:id
const deleteKos = asyncHandler(async (req, res) => {
  const existing = await findKosOrThrow(req.params.id);
  ensureKosAccess(existing, req.user);

  await prisma.kos.delete({ where: { id: existing.id } });

  res.json({
    success: true,
    message: 'Data kos berhasil dihapus',
  });
});

// POST /api/kos/:id/rooms
const addRoom = asyncHandler(async (req, res) => {
  const existing = await findKosOrThrow(req.params.id);
  ensureKosAccess(existing, req.user);

  const room = await prisma.room.create({
    data: {
      kosId: existing.id,
      roomNumber: req.body.roomNumber,
      status: req.body.status,
    },
  });

  res.status(201).json({
    success: true,
    message: 'Kamar berhasil ditambahkan',
    data: toPublicRoom(room),
  });
});

// PATCH /api/kos/:id/rooms/:roomId
const updateRoomStatus = asyncHandler(async (req, res) => {
  const existing = await findKosOrThrow(req.params.id);
  ensureKosAccess(existing, req.user);

  const roomId = parsePositiveId(req.params.roomId, 'ID kamar');
  const room = await prisma.room.findFirst({
    where: { id: roomId, kosId: existing.id },
  });
  if (!room) throw new AppError('Kamar tidak ditemukan pada kos ini', 404);

  const updated = await prisma.room.update({
    where: { id: room.id },
    data: { status: req.body.status },
  });

  res.json({
    success: true,
    message: 'Status kamar berhasil diperbarui',
    data: toPublicRoom(updated),
  });
});

// DELETE /api/kos/:id/rooms/:roomId
const deleteRoom = asyncHandler(async (req, res) => {
  const existing = await findKosOrThrow(req.params.id);
  ensureKosAccess(existing, req.user);

  const roomId = parsePositiveId(req.params.roomId, 'ID kamar');
  const room = await prisma.room.findFirst({
    where: { id: roomId, kosId: existing.id },
  });
  if (!room) throw new AppError('Kamar tidak ditemukan pada kos ini', 404);

  await prisma.room.delete({ where: { id: room.id } });

  res.json({
    success: true,
    message: 'Kamar berhasil dihapus',
  });
});

module.exports = {
  listCities,
  listFacilities,
  listKos,
  listMyKos,
  getKosDetail,
  createKos,
  updateKos,
  deleteKos,
  addRoom,
  updateRoomStatus,
  deleteRoom,
};
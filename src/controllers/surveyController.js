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

function formatSurvey(survey) {
  return {
    id: survey.id,
    kosId: survey.kosId,
    seekerId: survey.seekerId,
    date: survey.date,
    timeSlot: survey.timeSlot,
    notes: survey.notes,
    status: survey.status.toLowerCase(), // pending | approved | rejected
    createdAt: survey.createdAt,
    kos: survey.kos
      ? {
          id: survey.kos.id,
          name: survey.kos.name,
          address: survey.kos.address,
          price: survey.kos.price,
          city: survey.kos.city,
          ownerId: survey.kos.ownerId,
        }
      : undefined,
    seeker: survey.seeker
      ? {
          id: survey.seeker.id,
          name: survey.seeker.name,
          email: survey.seeker.email,
        }
      : undefined,
  };
}

const surveyInclude = {
  kos: {
    select: {
      id: true,
      name: true,
      address: true,
      price: true,
      ownerId: true,
      city: true,
    },
  },
  seeker: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
};

// POST /api/surveys (seeker)
const createSurvey = asyncHandler(async (req, res) => {
  const { kosId, date, timeSlot, notes } = req.body;

  const kos = await prisma.kos.findUnique({ where: { id: kosId } });
  if (!kos) {
    throw new AppError('Data kos tidak ditemukan', 404);
  }

  if (kos.ownerId === req.user.id) {
    throw new AppError('Pemilik kos tidak perlu mengajukan survei ke kos milik sendiri', 400);
  }

  const duplicatePending = await prisma.surveyRequest.findFirst({
    where: {
      seekerId: req.user.id,
      kosId,
      status: 'PENDING',
    },
  });

  if (duplicatePending) {
    throw new AppError('Anda masih memiliki pengajuan survei berstatus pending untuk kos ini', 409);
  }

  const created = await prisma.surveyRequest.create({
    data: {
      kosId,
      seekerId: req.user.id,
      date,
      timeSlot,
      notes: notes || null,
      status: 'PENDING',
    },
    include: surveyInclude,
  });

  res.status(201).json({
    success: true,
    message: 'Permintaan jadwal survei berhasil dikirim',
    data: formatSurvey(created),
  });
});

// GET /api/surveys/my (seeker melihat daftar survei yang dia ajukan)
const listMySurveys = asyncHandler(async (req, res) => {
  const surveys = await prisma.surveyRequest.findMany({
    where: { seekerId: req.user.id },
    orderBy: { createdAt: 'desc' },
    include: surveyInclude,
  });

  res.json({
    success: true,
    data: surveys.map(formatSurvey),
  });
});

// GET /api/surveys/incoming (owner melihat permintaan survei untuk kos miliknya)
const listIncomingSurveys = asyncHandler(async (req, res) => {
  const surveys = await prisma.surveyRequest.findMany({
    where:
      req.user.role === 'admin'
        ? undefined
        : { kos: { is: { ownerId: req.user.id } } },
    orderBy: { createdAt: 'desc' },
    include: surveyInclude,
  });

  res.json({
    success: true,
    data: surveys.map(formatSurvey),
  });
});

// PATCH /api/surveys/:id/status (owner pemilik kos atau admin)
const updateSurveyStatus = asyncHandler(async (req, res) => {
  const surveyId = parsePositiveId(req.params.id, 'ID survei');
  const { status } = req.body;

  const survey = await prisma.surveyRequest.findUnique({
    where: { id: surveyId },
    include: surveyInclude,
  });

  if (!survey) {
    throw new AppError('Permintaan survei tidak ditemukan', 404);
  }

  if (req.user.role !== 'admin' && survey.kos.ownerId !== req.user.id) {
    throw new AppError('Anda hanya dapat memproses survei untuk kos milik Anda sendiri', 403);
  }

  const updated = await prisma.surveyRequest.update({
    where: { id: survey.id },
    data: { status },
    include: surveyInclude,
  });

  res.json({
    success: true,
    message: `Status survei diperbarui menjadi ${status.toLowerCase()}`,
    data: formatSurvey(updated),
  });
});

module.exports = {
  createSurvey,
  listMySurveys,
  listIncomingSurveys,
  updateSurveyStatus,
};
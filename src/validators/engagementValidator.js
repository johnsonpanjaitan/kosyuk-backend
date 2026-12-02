const { z } = require('zod');

const surveyStatusEnum = z
  .string({ message: 'Status survei wajib diisi' })
  .trim()
  .toUpperCase()
  .pipe(
    z.enum(['APPROVED', 'REJECTED'], {
      message: 'Status survei harus approved atau rejected',
    })
  );

const createSurveySchema = z.object({
  kosId: z.coerce
    .number({ message: 'ID kos wajib diisi' })
    .int('ID kos tidak valid')
    .positive('ID kos tidak valid'),
  date: z.coerce
    .date({
      invalid_type_error: 'Tanggal survei tidak valid (gunakan format YYYY-MM-DD)',
      message: 'Tanggal survei wajib diisi',
    })
    .refine(
      (date) => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return date >= today;
      },
      {
        message: 'Tanggal survei tidak boleh di masa lalu',
      }
    ),
  timeSlot: z
    .string({ message: 'Jam/slot survei wajib diisi' })
    .trim()
    .min(3, 'Slot waktu minimal 3 karakter')
    .max(50, 'Slot waktu maksimal 50 karakter'),
  notes: z
    .string()
    .trim()
    .max(500, 'Catatan maksimal 500 karakter')
    .optional()
    .nullable(),
});

const updateSurveyStatusSchema = z.object({
  status: surveyStatusEnum,
});

module.exports = {
  createSurveySchema,
  updateSurveyStatusSchema,
};
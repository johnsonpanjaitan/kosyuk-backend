const { z } = require('zod');

const createReviewSchema = z.object({
  kosId: z.coerce
    .number({ message: 'ID kos wajib diisi' })
    .int('ID kos tidak valid')
    .positive('ID kos tidak valid'),
  rating: z.coerce
    .number({ message: 'Rating wajib diisi' })
    .int('Rating harus berupa angka bulat')
    .min(1, 'Rating minimal 1')
    .max(5, 'Rating maksimal 5'),
  comment: z
    .string()
    .trim()
    .max(1000, 'Komentar maksimal 1000 karakter')
    .optional()
    .nullable(),
});

const updateReviewSchema = z
  .object({
    rating: z.coerce
      .number()
      .int('Rating harus berupa angka bulat')
      .min(1, 'Rating minimal 1')
      .max(5, 'Rating maksimal 5')
      .optional(),
    comment: z
      .string()
      .trim()
      .max(1000, 'Komentar maksimal 1000 karakter')
      .optional()
      .nullable(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Minimal satu data ulasan harus dikirim untuk diperbarui',
  });

const createBookingSchema = z.object({
  roomId: z.coerce
    .number({ message: 'ID kamar wajib diisi' })
    .int('ID kamar tidak valid')
    .positive('ID kamar tidak valid'),
  startDate: z.coerce
    .date({
      invalid_type_error: 'Tanggal mulai sewa tidak valid (gunakan format YYYY-MM-DD)',
      message: 'Tanggal mulai sewa wajib diisi',
    })
    .refine(
      (date) => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return date >= today;
      },
      {
        message: 'Tanggal mulai sewa tidak boleh di masa lalu',
      }
    ),
  durationMonths: z.coerce
    .number({ message: 'Durasi sewa wajib diisi' })
    .int('Durasi sewa harus berupa angka bulat')
    .min(1, 'Durasi sewa minimal 1 bulan')
    .max(24, 'Durasi sewa maksimal 24 bulan'),
});

module.exports = {
  createReviewSchema,
  updateReviewSchema,
  createBookingSchema,
};
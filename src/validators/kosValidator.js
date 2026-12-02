const { z } = require('zod');

const kosTypeEnum = z
  .string({ message: 'Tipe kos wajib diisi' })
  .trim()
  .toUpperCase()
  .pipe(
    z.enum(['CAMPUR', 'PUTRA', 'PUTRI'], {
      message: 'Tipe kos harus campur, putra, atau putri',
    })
  );

const roomStatusEnum = z
  .string({ message: 'Status kamar wajib diisi' })
  .trim()
  .toUpperCase()
  .pipe(
    z.enum(['AVAILABLE', 'OCCUPIED'], {
      message: 'Status kamar harus available atau occupied',
    })
  );

const createKosSchema = z.object({
  cityId: z.coerce
    .number({ message: 'Kota wajib dipilih' })
    .int('ID kota tidak valid')
    .positive('ID kota tidak valid'),
  name: z
    .string({ message: 'Nama kos wajib diisi' })
    .trim()
    .min(3, 'Nama kos minimal 3 karakter')
    .max(150, 'Nama kos maksimal 150 karakter'),
  type: kosTypeEnum.default('CAMPUR'),
  price: z.coerce
    .number({ message: 'Harga wajib diisi' })
    .int('Harga harus berupa angka bulat')
    .min(50000, 'Harga minimal Rp 50.000'),
  address: z
    .string({ message: 'Alamat wajib diisi' })
    .trim()
    .min(5, 'Alamat minimal 5 karakter'),
  description: z
    .string({ message: 'Deskripsi wajib diisi' })
    .trim()
    .min(10, 'Deskripsi minimal 10 karakter'),
  facilityIds: z
    .array(z.coerce.number().int().positive('ID fasilitas tidak valid'))
    .optional()
    .default([]),
});

const updateKosSchema = createKosSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Minimal satu data kos harus dikirim untuk diperbarui',
  });

const createRoomSchema = z.object({
  roomNumber: z
    .string({ message: 'Nomor kamar wajib diisi' })
    .trim()
    .min(1, 'Nomor kamar wajib diisi')
    .max(30, 'Nomor kamar maksimal 30 karakter'),
  status: roomStatusEnum.optional().default('AVAILABLE'),
});

const updateRoomStatusSchema = z.object({
  status: roomStatusEnum,
});

module.exports = {
  createKosSchema,
  updateKosSchema,
  createRoomSchema,
  updateRoomStatusSchema,
};
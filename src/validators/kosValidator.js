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

const optionalPositiveInt = z.preprocess(
  (val) => (val === '' || val === undefined || val === null ? undefined : val),
  z.coerce.number().int('Harus berupa angka bulat').positive('Harus lebih dari 0').optional()
);

const optionalNonNegativeInt = z.preprocess(
  (val) => (val === '' || val === undefined || val === null ? undefined : val),
  z.coerce.number().int('Harus berupa angka bulat').min(0, 'Tidak boleh negatif').optional()
);

const optionalBoolean = z.preprocess((val) => {
  if (val === '' || val === undefined || val === null) return undefined;
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const lower = val.trim().toLowerCase();
    if (lower === 'true' || lower === '1') return true;
    if (lower === 'false' || lower === '0') return false;
  }
  return val;
}, z.boolean({ message: 'Nilai harus true atau false' }).optional());

const facilityIdsQuerySchema = z.preprocess((val) => {
  if (val === '' || val === undefined || val === null) return undefined;
  if (Array.isArray(val)) {
    return val
      .flatMap((item) => String(item).split(','))
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (typeof val === 'string') {
    return val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return val;
}, z.array(z.coerce.number().int('ID fasilitas tidak valid').positive('ID fasilitas tidak valid')).optional());

const listKosQuerySchema = z
  .object({
    q: z.string().trim().max(100, 'Kata kunci maksimal 100 karakter').optional(),
    cityId: optionalPositiveInt,
    city: z.string().trim().max(100).optional(),
    type: z.preprocess(
      (val) => (typeof val === 'string' && val.trim() ? val.trim().toUpperCase() : undefined),
      z
        .enum(['CAMPUR', 'PUTRA', 'PUTRI'], {
          message: 'Tipe kos harus campur, putra, atau putri',
        })
        .optional()
    ),
    minPrice: optionalNonNegativeInt,
    maxPrice: optionalNonNegativeInt,
    facilities: facilityIdsQuerySchema,
    onlyAvailable: optionalBoolean,
    sort: z
      .enum(['newest', 'price_asc', 'price_desc'], {
        message: 'Sort harus newest, price_asc, atau price_desc',
      })
      .optional()
      .default('newest'),
    page: optionalPositiveInt.default(1),
    limit: z.preprocess(
      (val) => (val === '' || val === undefined || val === null ? undefined : val),
      z.coerce
        .number()
        .int('Limit harus berupa angka bulat')
        .min(1, 'Limit minimal 1')
        .max(50, 'Limit maksimal 50')
        .optional()
        .default(10)
    ),
  })
  .refine(
    (data) =>
      data.minPrice === undefined ||
      data.maxPrice === undefined ||
      data.minPrice <= data.maxPrice,
    {
      message: 'minPrice tidak boleh lebih besar dari maxPrice',
      path: ['minPrice'],
    }
  );

module.exports = {
  createKosSchema,
  updateKosSchema,
  createRoomSchema,
  updateRoomStatusSchema,
  listKosQuerySchema,
};
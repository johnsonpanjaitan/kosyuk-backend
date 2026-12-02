const { z } = require('zod');

const registerSchema = z.object({
  name: z
    .string({ message: 'Nama wajib diisi' })
    .trim()
    .min(2, 'Nama minimal 2 karakter')
    .max(100, 'Nama maksimal 100 karakter'),
  email: z
    .string({ message: 'Email wajib diisi' })
    .trim()
    .toLowerCase()
    .email('Format email tidak valid'),
  // bcrypt hanya membaca 72 karakter pertama, jadi dibatasi sampai 72
  password: z
    .string({ message: 'Kata sandi wajib diisi' })
    .min(6, 'Kata sandi minimal 6 karakter')
    .max(72, 'Kata sandi maksimal 72 karakter'),
  // Admin TIDAK bisa dipilih lewat registrasi
  role: z
    .enum(['seeker', 'owner'], { message: 'Role harus seeker atau owner' })
    .default('seeker'),
});

const loginSchema = z.object({
  email: z
    .string({ message: 'Email wajib diisi' })
    .trim()
    .toLowerCase()
    .email('Format email tidak valid'),
  password: z.string({ message: 'Kata sandi wajib diisi' }).min(1, 'Kata sandi wajib diisi'),
});

module.exports = { registerSchema, loginSchema };
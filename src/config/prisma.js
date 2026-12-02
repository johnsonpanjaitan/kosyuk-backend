const { PrismaClient } = require('@prisma/client');

// Satu koneksi yang dipakai bersama oleh seluruh aplikasi
const prisma = new PrismaClient();

module.exports = prisma;
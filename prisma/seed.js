require('dotenv').config();
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const cities = [
  // Jawa
  ['Yogyakarta', 'DI Yogyakarta'], ['Jakarta', 'DKI Jakarta'], ['Bandung', 'Jawa Barat'],
  ['Surabaya', 'Jawa Timur'], ['Semarang', 'Jawa Tengah'], ['Malang', 'Jawa Timur'],
  ['Surakarta (Solo)', 'Jawa Tengah'], ['Bogor', 'Jawa Barat'], ['Depok', 'Jawa Barat'],
  ['Tangerang', 'Banten'], ['Tangerang Selatan', 'Banten'], ['Bekasi', 'Jawa Barat'],
  ['Cirebon', 'Jawa Barat'], ['Purwokerto', 'Jawa Tengah'], ['Jember', 'Jawa Timur'],
  // Sumatera
  ['Medan', 'Sumatera Utara'], ['Palembang', 'Sumatera Selatan'], ['Padang', 'Sumatera Barat'],
  ['Pekanbaru', 'Riau'], ['Bandar Lampung', 'Lampung'], ['Batam', 'Kepulauan Riau'],
  ['Banda Aceh', 'Aceh'], ['Jambi', 'Jambi'], ['Bengkulu', 'Bengkulu'],
  // Bali & Nusa Tenggara
  ['Denpasar', 'Bali'], ['Badung', 'Bali'], ['Mataram', 'Nusa Tenggara Barat'],
  ['Kupang', 'Nusa Tenggara Timur'], ['Labuan Bajo', 'Nusa Tenggara Timur'],
  // Kalimantan
  ['Balikpapan', 'Kalimantan Timur'], ['Samarinda', 'Kalimantan Timur'],
  ['Banjarmasin', 'Kalimantan Selatan'], ['Pontianak', 'Kalimantan Barat'],
  ['Palangka Raya', 'Kalimantan Tengah'],
  // Sulawesi
  ['Makassar', 'Sulawesi Selatan'], ['Manado', 'Sulawesi Utara'], ['Palu', 'Sulawesi Tengah'],
  ['Kendari', 'Sulawesi Tenggara'], ['Gorontalo', 'Gorontalo'],
  // Maluku & Papua
  ['Ambon', 'Maluku'], ['Jayapura', 'Papua'], ['Sorong', 'Papua Barat Daya'],
  ['Ternate', 'Maluku Utara'],
];

const facilities = [
  'AC', 'Wi-Fi', 'Kamar mandi dalam', 'Kasur', 'Lemari', 'Meja belajar',
  'Parkir motor', 'Parkir mobil', 'Dapur bersama', 'Dapur pribadi',
  'Smart TV', 'Water heater', 'Kolam renang', 'Gym', 'Security 24 Jam',
  'Balkon', 'Rooftop cafe', 'Bathtub', 'Smart Home', 'CCTV',
];

async function main() {
  // skipDuplicates: aman dijalankan berulang, data yang sudah ada dilewati
  const c = await prisma.city.createMany({
    data: cities.map(([name, province]) => ({ name, province })),
    skipDuplicates: true,
  });

  const f = await prisma.facility.createMany({
    data: facilities.map((name) => ({ name })),
    skipDuplicates: true,
  });

  console.log(`Seed selesai: ${c.count} kota baru, ${f.count} fasilitas baru`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
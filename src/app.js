const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Daftar alamat frontend yang diizinkan, dibaca dari .env
const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const corsOriginConfig =
  allowedOrigins.length === 0 || allowedOrigins.includes('*')
    ? '*'
    : allowedOrigins;

app.use(
  helmet({
    crossOriginResourcePolicy: false,
  })
);
app.use(cors({ origin: corsOriginConfig }));
app.use(morgan('dev'));
app.use(express.json());

// Sajikan folder uploads agar foto kos bisa diakses via /uploads/kos/...
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

app.use('/api', routes); // semua rute diawali /api
app.use(notFound); // harus setelah semua rute
app.use(errorHandler); // harus paling akhir

module.exports = app;
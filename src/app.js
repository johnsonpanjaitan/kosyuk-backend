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

app.use(helmet());                          // header keamanan
app.use(cors({ origin: allowedOrigins }));  // izinkan frontend
app.use(morgan('dev'));                     // log request di terminal
app.use(express.json());                    // baca body JSON dari request

app.use('/api', routes);                    // semua rute diawali /api

app.use(notFound);                          // harus setelah semua rute
app.use(errorHandler);                      // harus paling akhir

module.exports = app;
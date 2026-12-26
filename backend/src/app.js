import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import 'dotenv/config';
import { q } from './db.js';
import { auth } from './auth.js';
import authRoutes from './routes/auth.js';
import masters from './routes/masters.js';
import invoices from './routes/invoices.js';
import expenses from './routes/expenses.js';
import reports from './routes/reports.js';
import ai from './routes/ai.js';
import { ApiError } from './validate.js';

export const app = express();
app.set('trust proxy', 1); // correct client IP behind Render's proxy
app.use(helmet());
if (process.env.CORS_ORIGIN) app.use(cors({ origin: process.env.CORS_ORIGIN.split(',') }));
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', async (_req, res) => {
  try { await q('select 1'); res.json({ ok: true }); }
  catch { res.status(503).json({ ok: false }); }
});
app.use('/api', authRoutes);
app.use('/api', auth, masters, invoices, expenses, reports, ai);
app.use('/api', (_req, _res, next) => next(new ApiError(404, 'API route not found')));

// Serve the built React app (single URL deployment)
const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../frontend/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.use((req, res, next) => (req.method === 'GET' ? res.sendFile(path.join(dist, 'index.html')) : next()));
}

app.use((err, _req, res, _next) => {
  const dbErrors = { 23505: 'That record already exists', 23503: 'Referenced record not found', 23514: 'Value breaks a data rule' };
  if (dbErrors[err.code]) return res.status(400).json({ error: dbErrors[err.code] });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong on the server' : err.message });
});

import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import qs from 'qs';
import { HttpError } from './errors.js';
import { migrate } from './migrate.js';
import adminRoutes from './routes/admin.js';
import contentTypeRoutes from './routes/contentTypes.js';
import contentRoutes from './routes/content.js';
import publicRoutes from './routes/public.js';

if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not set (see .env.example)');
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set (see .env.example)');

const app = Fastify({
  logger: true,
  // Parses filters[title][$eq]=x and pagination[page]=2 into nested objects
  querystringParser: (s) => qs.parse(s, { arrayLimit: 100 }),
});

await app.register(cors, {
  origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
});
await app.register(jwt, { secret: process.env.JWT_SECRET, sign: { expiresIn: '12h' } });

app.decorate('authenticate', async (req) => {
  try { await req.jwtVerify(); } catch { throw new HttpError(401, 'Unauthorized'); }
});
app.decorate('requireAdmin', async (req) => {
  await app.authenticate(req);
  if (req.user.role !== 'admin') throw new HttpError(403, 'Only admins can do this');
});

app.setErrorHandler((err, req, reply) => {
  let status = err.statusCode ?? 500;
  let message = err.message;
  if (['22P02', '22007', '22003'].includes(err.code)) { status = 400; message = 'A filter or value has the wrong format'; }
  if (err.code === '23505') { status = 409; message = 'That value already exists'; }
  if (status >= 500) req.log.error(err);
  reply.status(status).send({
    error: { status, message: status >= 500 ? 'Internal server error' : message, details: err.details },
  });
});

await app.register(adminRoutes);
await app.register(contentTypeRoutes);
await app.register(contentRoutes);
await app.register(publicRoutes);

app.get('/health', async () => ({ ok: true }));

// Tables already exist (npm run seed creates them), so don't block startup on the database
migrate().catch((err) => console.error('Startup migration failed:', err.message));
await app.listen({ port: Number(process.env.PORT) || 1338, host: '0.0.0.0' });

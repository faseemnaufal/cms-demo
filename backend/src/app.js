import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import qs from 'qs';
import { HttpError } from './errors.js';
import adminRoutes from './routes/admin.js';
import contentTypeRoutes from './routes/contentTypes.js';
import contentRoutes from './routes/content.js';
import publicRoutes from './routes/public.js';

export async function buildApp() {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not set');
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');

  const app = Fastify({
    logger: true,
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
  return app;
}
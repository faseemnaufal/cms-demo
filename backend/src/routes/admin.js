import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { q } from '../db.js';
import { HttpError } from '../errors.js';

export const hashToken = (t) => crypto.createHash('sha256').update(t).digest('hex');
const publicUser = (u) => ({ id: u.id, email: u.email, name: u.name, role: u.role, createdAt: u.created_at });

export default async function adminRoutes(app) {
  app.post('/admin/login', async (req) => {
    const { email, password } = req.body || {};
    const { rows } = await q('SELECT * FROM users WHERE email = $1', [String(email || '').toLowerCase()]);
    const user = rows[0];
    if (!user || !(await bcrypt.compare(String(password || ''), user.password_hash))) {
      throw new HttpError(401, 'Wrong email or password');
    }
    const token = app.jwt.sign({ id: user.id, email: user.email, role: user.role });
    return { token, user: publicUser(user) };
  });

  app.get('/admin/me', { preHandler: app.authenticate }, async (req) => {
    const { rows } = await q('SELECT * FROM users WHERE id = $1', [req.user.id]);
    if (!rows[0]) throw new HttpError(401, 'Unauthorized');
    return { user: publicUser(rows[0]) };
  });

  // ----- users (admin only)
  app.get('/admin/users', { preHandler: app.requireAdmin }, async () => {
    const { rows } = await q('SELECT * FROM users ORDER BY id');
    return { data: rows.map(publicUser) };
  });

  app.post('/admin/users', { preHandler: app.requireAdmin }, async (req, reply) => {
    const { email, name, password, role } = req.body || {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '')) throw new HttpError(400, 'Enter a valid email');
    if (String(password || '').length < 8) throw new HttpError(400, 'Password must be at least 8 characters');
    const hash = await bcrypt.hash(password, 10);
    const { rows } = await q(
      'INSERT INTO users (email, name, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING *',
      [email.toLowerCase(), name || null, hash, role === 'admin' ? 'admin' : 'editor']
    );
    reply.code(201);
    return { data: publicUser(rows[0]) };
  });

  app.delete('/admin/users/:id', { preHandler: app.requireAdmin }, async (req, reply) => {
    if (Number(req.params.id) === req.user.id) throw new HttpError(400, 'You cannot delete your own account');
    await q('DELETE FROM users WHERE id = $1', [req.params.id]);
    reply.code(204).send();
  });

  // ----- API tokens (admin only)
  app.get('/admin/tokens', { preHandler: app.requireAdmin }, async () => {
    const { rows } = await q('SELECT id, name, type, created_at AS "createdAt" FROM api_tokens ORDER BY id DESC');
    return { data: rows };
  });

  app.post('/admin/tokens', { preHandler: app.requireAdmin }, async (req, reply) => {
    const { name, type } = req.body || {};
    if (!String(name || '').trim()) throw new HttpError(400, 'Give the token a name');
    const token = crypto.randomBytes(32).toString('hex');
    const { rows } = await q(
      'INSERT INTO api_tokens (name, token_hash, type) VALUES ($1, $2, $3) RETURNING id, name, type, created_at AS "createdAt"',
      [name.trim(), hashToken(token), type === 'full-access' ? 'full-access' : 'read-only']
    );
    reply.code(201);
    return { data: { ...rows[0], token } }; // plaintext shown once
  });

  app.delete('/admin/tokens/:id', { preHandler: app.requireAdmin }, async (req, reply) => {
    await q('DELETE FROM api_tokens WHERE id = $1', [req.params.id]);
    reply.code(204).send();
  });
}

import bcrypt from 'bcryptjs';
import { q, pool } from './db.js';
import { migrate } from './migrate.js';

await migrate();
const email = process.env.ADMIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;
if (!email || !password) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env');
const hash = await bcrypt.hash(password, 10);
await q(
  `INSERT INTO users (email, name, password_hash, role) VALUES ($1, 'Admin', $2, 'admin')
   ON CONFLICT (email) DO NOTHING`,
  [email.toLowerCase(), hash]
);
console.log(`Admin user ready: ${email}`);
await pool.end();

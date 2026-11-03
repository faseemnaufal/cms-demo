import 'dotenv/config';
import pg from 'pg';

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  connectionTimeoutMillis: 10000,
  idleTimeoutMillis: 10000,
});
pool.on('error', (err) => console.error('Idle database client error:', err.message));
export const q = (text, params) => pool.query(text, params);
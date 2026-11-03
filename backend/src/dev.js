import { buildApp } from './app.js';
import { migrate } from './migrate.js';

const app = await buildApp();
await migrate();
await app.listen({ port: Number(process.env.PORT) || 1338, host: '0.0.0.0' });
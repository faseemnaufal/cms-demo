import { buildApp } from '../src/app.js';

let appPromise;

export default async function handler(req, res) {
  try {
    appPromise ??= buildApp().then(async (app) => {
      await app.ready();
      return app;
    });
    const app = await appPromise;
    app.server.emit('request', req, res);
  } catch (err) {
    appPromise = undefined;
    console.error('Startup failed:', err);
    res.statusCode = 500;
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ error: { message: `Startup failed: ${err.message}` } }));
  }
}
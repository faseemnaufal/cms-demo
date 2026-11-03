// Public content API, close to Strapi's shape:
//   GET /api/:plural?filters[title][$containsi]=x&sort=createdAt:desc&pagination[page]=1&populate=*
import { q } from '../db.js';
import { HttpError } from '../errors.js';
import { getTypeByApiName } from '../contentTypes.js';
import * as svc from '../entries.js';
import { hashToken } from './admin.js';

const toId = (v) => {
  const n = Number(v);
  if (!Number.isInteger(n)) throw new HttpError(400, 'Invalid id');
  return n;
};

async function apiAuth(req) {
  const header = req.headers.authorization;
  if (!header) {
    if (req.method === 'GET' && process.env.PUBLIC_READ === 'true') return;
    throw new HttpError(401, 'Missing API token');
  }
  const { rows } = await q('SELECT type FROM api_tokens WHERE token_hash = $1', [hashToken(header.replace(/^Bearer\s+/i, ''))]);
  if (!rows[0]) throw new HttpError(401, 'Invalid API token');
  if (req.method !== 'GET' && rows[0].type !== 'full-access') throw new HttpError(403, 'This token is read-only');
}

export default async function publicRoutes(app) {
  const opts = { preHandler: apiAuth };
  const type = (req) => getTypeByApiName(req.params.name);
  const publishNow = (req) => req.query.status === 'published';

  app.get('/api/:name', opts, async (req) => {
    const ct = await type(req);
    return ct.kind === 'single'
      ? svc.getSingle(ct, req.query, { publishedOnly: true })
      : svc.listEntries(ct, req.query, { publishedOnly: true });
  });

  app.get('/api/:name/:id', opts, async (req) =>
    svc.getEntry(await type(req), toId(req.params.id), req.query, { publishedOnly: true }));

  app.post('/api/:name', opts, async (req, reply) => {
    reply.code(201);
    return svc.createEntry(await type(req), req.body?.data, { publish: publishNow(req) });
  });

  app.put('/api/:name', opts, async (req) => {
    const ct = await type(req);
    if (ct.kind !== 'single') throw new HttpError(404, 'Use /api/:name/:id for collection types');
    return svc.saveSingle(ct, req.body?.data, { publish: publishNow(req) });
  });

  app.put('/api/:name/:id', opts, async (req) => {
    const ct = await type(req);
    const id = toId(req.params.id);
    const res = await svc.updateEntry(ct, id, req.body?.data);
    return publishNow(req) ? svc.setPublished(ct, id, true) : res;
  });

  app.delete('/api/:name/:id', opts, async (req, reply) => {
    await svc.deleteEntry(await type(req), toId(req.params.id));
    reply.code(204).send();
  });
}

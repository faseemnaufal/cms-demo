// Admin-side entry management (JWT auth, sees drafts)
import { getTypeByUid } from '../contentTypes.js';
import { HttpError } from '../errors.js';
import * as svc from '../entries.js';

const toId = (v) => {
  const n = Number(v);
  if (!Number.isInteger(n)) throw new HttpError(400, 'Invalid id');
  return n;
};

export default async function contentRoutes(app) {
  const auth = { preHandler: app.authenticate };
  const base = '/admin/content/:uid';
  const type = (req) => getTypeByUid(req.params.uid);

  app.get(base, auth, async (req) => svc.listEntries(await type(req), req.query));
  app.post(base, auth, async (req, reply) => {
    reply.code(201);
    return svc.createEntry(await type(req), req.body?.data, { publish: req.query.publish === 'true' });
  });

  // single types
  app.get(`${base}/single`, auth, async (req) => svc.getSingle(await type(req), req.query));
  app.put(`${base}/single`, auth, async (req) =>
    svc.saveSingle(await type(req), req.body?.data, { publish: req.query.publish === 'true' }));

  app.get(`${base}/:id`, auth, async (req) => svc.getEntry(await type(req), toId(req.params.id), req.query));
  app.put(`${base}/:id`, auth, async (req) => svc.updateEntry(await type(req), toId(req.params.id), req.body?.data));
  app.delete(`${base}/:id`, auth, async (req, reply) => {
    await svc.deleteEntry(await type(req), toId(req.params.id));
    reply.code(204).send();
  });
  app.post(`${base}/:id/publish`, auth, async (req) => svc.setPublished(await type(req), toId(req.params.id), true));
  app.post(`${base}/:id/unpublish`, auth, async (req) => svc.setPublished(await type(req), toId(req.params.id), false));
}

import { q } from '../db.js';
import { HttpError } from '../errors.js';
import { listTypes, getTypeByUid } from '../contentTypes.js';
import { validateContentTypeDef } from '../validation.js';

export default async function contentTypeRoutes(app) {
  app.get('/admin/content-types', { preHandler: app.authenticate }, async () => ({ data: await listTypes() }));

  app.get('/admin/content-types/:uid', { preHandler: app.authenticate }, async (req) => ({
    data: await getTypeByUid(req.params.uid),
  }));

  app.post('/admin/content-types', { preHandler: app.requireAdmin }, async (req, reply) => {
    const def = validateContentTypeDef(req.body, await listTypes());
    await q(
      'INSERT INTO content_types (uid, singular, plural, kind, draft_publish, fields) VALUES ($1,$2,$3,$4,$5,$6)',
      [def.uid, def.singular, def.plural, def.kind, def.draftPublish, JSON.stringify(def.fields)]
    );
    reply.code(201);
    return { data: await getTypeByUid(def.uid) };
  });

  app.put('/admin/content-types/:uid', { preHandler: app.requireAdmin }, async (req) => {
    const existing = await getTypeByUid(req.params.uid);
    const others = (await listTypes()).filter((t) => t.uid !== existing.uid);
    const def = validateContentTypeDef(req.body, others, existing);
    await q(
      'UPDATE content_types SET plural=$2, draft_publish=$3, fields=$4, updated_at=now() WHERE uid=$1',
      [existing.uid, def.plural, def.draftPublish, JSON.stringify(def.fields)]
    );
    return { data: await getTypeByUid(existing.uid) };
  });

  app.delete('/admin/content-types/:uid', { preHandler: app.requireAdmin }, async (req, reply) => {
    const ct = await getTypeByUid(req.params.uid);
    await q('DELETE FROM content_types WHERE uid = $1', [ct.uid]); // entries cascade
    reply.code(204).send();
  });
}

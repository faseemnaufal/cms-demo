import { q } from './db.js';
import { HttpError } from './errors.js';

export const toCt = (r) => ({
  uid: r.uid, singular: r.singular, plural: r.plural, kind: r.kind,
  draftPublish: r.draft_publish, fields: r.fields,
  createdAt: r.created_at, updatedAt: r.updated_at,
});

export async function listTypes() {
  const { rows } = await q('SELECT * FROM content_types ORDER BY created_at');
  return rows.map(toCt);
}

export async function getTypeByUid(uid) {
  const { rows } = await q('SELECT * FROM content_types WHERE uid = $1', [uid]);
  if (!rows[0]) throw new HttpError(404, `Content type "${uid}" not found`);
  return toCt(rows[0]);
}

// Public API name: plural for collections, singular for single types
export async function getTypeByApiName(name) {
  const { rows } = await q(
    `SELECT * FROM content_types WHERE (kind = 'collection' AND plural = $1) OR (kind = 'single' AND singular = $1)`,
    [name]
  );
  if (!rows[0]) throw new HttpError(404, `Unknown content type "${name}"`);
  return toCt(rows[0]);
}

import { q } from './db.js';
import { HttpError } from './errors.js';
import { validateEntry } from './validation.js';
import { buildWhere, buildOrder, parsePagination, parsePopulate } from './query.js';

export const flatten = (r) => ({
  id: r.id, ...r.data,
  createdAt: r.created_at, updatedAt: r.updated_at, publishedAt: r.published_at,
});

async function populate(ct, items, names, publishedOnly) {
  const fields = ct.fields.filter((f) => names.includes(f.name));
  if (!fields.length || !items.length) return items;
  const ids = new Set();
  for (const it of items) for (const f of fields) [].concat(it[f.name] ?? []).forEach((id) => ids.add(id));
  if (!ids.size) return items;
  const { rows } = await q(
    `SELECT * FROM entries WHERE id = ANY($1::int[]) ${publishedOnly ? 'AND published_at IS NOT NULL' : ''}`,
    [[...ids]]
  );
  const map = new Map(rows.map((r) => [r.id, flatten(r)]));
  return items.map((it) => {
    const copy = { ...it };
    for (const f of fields) {
      const v = it[f.name];
      if (v == null) continue;
      copy[f.name] = f.relation === 'many' ? v.map((id) => map.get(id)).filter(Boolean) : map.get(v) ?? null;
    }
    return copy;
  });
}

export async function listEntries(ct, query, { publishedOnly = false } = {}) {
  const ctx = { params: [ct.uid] };
  const where = ['e.content_type = $1'];
  if (publishedOnly) where.push('e.published_at IS NOT NULL');
  const filters = buildWhere(ct, query.filters, ctx);
  if (filters) where.push(filters);
  const whereSql = where.join(' AND ');
  const { page, pageSize } = parsePagination(query);

  const total = (await q(`SELECT count(*)::int AS n FROM entries e WHERE ${whereSql}`, ctx.params)).rows[0].n;
  const { rows } = await q(
    `SELECT e.* FROM entries e WHERE ${whereSql} ORDER BY ${buildOrder(ct, query.sort)}
     LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
    ctx.params
  );
  const data = await populate(ct, rows.map(flatten), parsePopulate(ct, query), publishedOnly);
  return { data, meta: { pagination: { page, pageSize, pageCount: Math.ceil(total / pageSize), total } } };
}

async function getRow(ct, id, publishedOnly) {
  const { rows } = await q(
    `SELECT * FROM entries WHERE id = $1 AND content_type = $2 ${publishedOnly ? 'AND published_at IS NOT NULL' : ''}`,
    [id, ct.uid]
  );
  if (!rows[0]) throw new HttpError(404, 'Entry not found');
  return rows[0];
}

export async function getEntry(ct, id, query, { publishedOnly = false } = {}) {
  const row = await getRow(ct, id, publishedOnly);
  const [item] = await populate(ct, [flatten(row)], parsePopulate(ct, query), publishedOnly);
  return { data: item, meta: {} };
}

export async function getSingle(ct, query, { publishedOnly = false } = {}) {
  const { rows } = await q(
    `SELECT * FROM entries WHERE content_type = $1 ${publishedOnly ? 'AND published_at IS NOT NULL' : ''} ORDER BY id LIMIT 1`,
    [ct.uid]
  );
  if (!rows[0]) throw new HttpError(404, 'Entry not found');
  const [item] = await populate(ct, [flatten(rows[0])], parsePopulate(ct, query), publishedOnly);
  return { data: item, meta: {} };
}

async function assertUnique(ct, data, selfId = null) {
  for (const f of ct.fields.filter((x) => x.unique && data[x.name] != null)) {
    const { rowCount } = await q(
      `SELECT 1 FROM entries WHERE content_type = $1 AND data->>$2::text = $3::text AND ($4::int IS NULL OR id <> $4::int) LIMIT 1`,
      [ct.uid, f.name, String(data[f.name]), selfId]
    );
    if (rowCount) throw new HttpError(400, 'Validation failed', [{ field: f.name, message: 'must be unique' }]);
  }
}

async function assertRelations(data, ct) {
  for (const f of ct.fields.filter((x) => x.type === 'relation' && data[x.name] != null)) {
    const ids = [...new Set([].concat(data[f.name]))];
    if (!ids.length) continue;
    const { rows } = await q('SELECT id FROM entries WHERE id = ANY($1::int[]) AND content_type = $2', [ids, f.target]);
    if (rows.length !== ids.length) throw new HttpError(400, 'Validation failed', [{ field: f.name, message: `refers to ${f.target} entries that do not exist` }]);
  }
}

export async function createEntry(ct, input, { publish = false } = {}) {
  const data = validateEntry(ct, input);
  await assertUnique(ct, data);
  await assertRelations(data, ct);
  const publishNow = publish || !ct.draftPublish;
  const { rows } = await q(
    `INSERT INTO entries (content_type, data, published_at) VALUES ($1, $2, ${publishNow ? 'now()' : 'NULL'}) RETURNING *`,
    [ct.uid, data]
  );
  return { data: flatten(rows[0]), meta: {} };
}

export async function updateEntry(ct, id, input) {
  const existing = await getRow(ct, id, false);
  const patch = validateEntry(ct, input, true);
  const data = { ...existing.data, ...patch };
  await assertUnique(ct, patch, id);
  await assertRelations(patch, ct);
  const { rows } = await q(
    'UPDATE entries SET data = $1, updated_at = now() WHERE id = $2 AND content_type = $3 RETURNING *',
    [data, id, ct.uid]
  );
  return { data: flatten(rows[0]), meta: {} };
}

export async function saveSingle(ct, input, opts) {
  const { rows } = await q('SELECT id FROM entries WHERE content_type = $1 ORDER BY id LIMIT 1', [ct.uid]);
  return rows[0] ? updateEntry(ct, rows[0].id, input) : createEntry(ct, input, opts);
}

export async function deleteEntry(ct, id) {
  const { rowCount } = await q('DELETE FROM entries WHERE id = $1 AND content_type = $2', [id, ct.uid]);
  if (!rowCount) throw new HttpError(404, 'Entry not found');
}

export async function setPublished(ct, id, published) {
  const { rows } = await q(
    `UPDATE entries SET published_at = ${published ? 'now()' : 'NULL'}, updated_at = now()
     WHERE id = $1 AND content_type = $2 RETURNING *`,
    [id, ct.uid]
  );
  if (!rows[0]) throw new HttpError(404, 'Entry not found');
  return { data: flatten(rows[0]), meta: {} };
}

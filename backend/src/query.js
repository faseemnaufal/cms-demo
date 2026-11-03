// Translates Strapi-style query params (filters, sort, pagination, populate) into SQL.
import { HttpError } from './errors.js';

const SYS = { id: 'e.id', createdAt: 'e.created_at', updatedAt: 'e.updated_at', publishedAt: 'e.published_at' };
const CMP = { $eq: '=', $ne: '<>', $gt: '>', $gte: '>=', $lt: '<', $lte: '<=' };
const LIKE = {
  $contains: ['LIKE', '%x%'], $notContains: ['NOT LIKE', '%x%'],
  $containsi: ['ILIKE', '%x%'], $notContainsi: ['NOT ILIKE', '%x%'],
  $startsWith: ['LIKE', 'x%'], $endsWith: ['LIKE', '%x'],
};
const escLike = (s) => s.replace(/[\\%_]/g, '\\$&');
const toArray = (v) => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : [v]);

// Field names are only ever inlined after being matched against the content type's own fields.
function column(ct, name) {
  if (SYS[name]) return { expr: SYS[name], text: `${SYS[name]}::text` };
  const f = ct.fields.find((x) => x.name === name);
  if (!f || f.type === 'media' || f.type === 'json' || (f.type === 'relation' && f.relation === 'many')) {
    throw new HttpError(400, `Cannot filter or sort on "${name}"`);
  }
  const raw = `(e.data->>'${f.name}')`;
  if (f.type === 'number') return { expr: `${raw}::numeric`, text: raw };
  if (f.type === 'boolean') return { expr: `${raw}::boolean`, text: raw };
  if (f.type === 'relation') return { expr: `${raw}::int`, text: raw };
  return { expr: raw, text: raw };
}

function cond(ct, name, op, v, ctx) {
  const col = column(ct, name);
  const p = (x) => { ctx.params.push(x); return `$${ctx.params.length}`; };
  if (op in CMP) {
    if (v === null && op === '$eq') return `${col.expr} IS NULL`;
    return `${col.expr} ${CMP[op]} ${p(v)}`;
  }
  if (op === '$null') return `${col.expr} IS ${String(v) === 'true' ? '' : 'NOT '}NULL`;
  if (op === '$in' || op === '$notIn') {
    const arr = toArray(v);
    if (!arr.length) return op === '$in' ? 'FALSE' : 'TRUE';
    return `${col.expr} ${op === '$in' ? 'IN' : 'NOT IN'} (${arr.map(p).join(', ')})`;
  }
  if (op in LIKE) {
    const [kw, tpl] = LIKE[op];
    return `${col.text} ${kw} ${p(tpl.replace('x', () => escLike(String(v))))}`;
  }
  throw new HttpError(400, `Unknown filter operator "${op}"`);
}

function build(ct, node, ctx) {
  const parts = [];
  for (const [key, val] of Object.entries(node || {})) {
    if (key === '$and' || key === '$or') {
      const sub = Object.values(val || {}).map((n) => build(ct, n, ctx)).filter(Boolean);
      if (sub.length) parts.push(`(${sub.join(key === '$and' ? ' AND ' : ' OR ')})`);
    } else if (key === '$not') {
      const sub = build(ct, val, ctx);
      if (sub) parts.push(`NOT (${sub})`);
    } else {
      const ops = val && typeof val === 'object' && !Array.isArray(val) ? val : { $eq: val };
      for (const [op, v] of Object.entries(ops)) parts.push(cond(ct, key, op, v, ctx));
    }
  }
  return parts.join(' AND ');
}

export const buildWhere = (ct, filters, ctx) => build(ct, filters, ctx);

export function buildOrder(ct, sort) {
  const items = (Array.isArray(sort) ? sort : String(sort ?? '').split(',')).map((s) => s.trim()).filter(Boolean);
  if (!items.length) return 'e.created_at DESC, e.id DESC';
  const parts = items.map((s) => {
    const [name, d = 'asc'] = s.split(':');
    const dir = d.toLowerCase();
    if (!['asc', 'desc'].includes(dir)) throw new HttpError(400, `Invalid sort direction "${d}"`);
    return `${column(ct, name).expr} ${dir.toUpperCase()} NULLS LAST`;
  });
  return `${parts.join(', ')}, e.id ASC`;
}

export function parsePagination(query) {
  const page = Math.max(1, parseInt(query?.pagination?.page ?? 1, 10) || 1);
  const pageSize = Math.min(100, Math.max(1, parseInt(query?.pagination?.pageSize ?? 25, 10) || 25));
  return { page, pageSize };
}

export function parsePopulate(ct, query) {
  const rel = ct.fields.filter((f) => f.type === 'relation').map((f) => f.name);
  const p = query?.populate;
  if (!p) return [];
  if (p === '*') return rel;
  const list = Array.isArray(p) ? p : typeof p === 'string' ? p.split(',') : Object.keys(p);
  return list.map((s) => s.trim()).filter((s) => rel.includes(s));
}

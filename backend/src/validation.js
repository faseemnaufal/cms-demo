import { HttpError } from './errors.js';

export const FIELD_TYPES = [
  'string', 'text', 'richtext', 'email', 'number', 'boolean',
  'date', 'datetime', 'enumeration', 'media', 'json', 'relation',
];
const RESERVED = ['id', 'createdAt', 'updatedAt', 'publishedAt', 'status'];
const NAME_RE = /^[a-zA-Z][a-zA-Z0-9_]*$/;
const SLUG_RE = /^[a-z][a-z0-9-]*$/;
const TEXTY = ['string', 'text', 'richtext', 'email'];

/* ---------- content type definitions ---------- */

export function validateContentTypeDef(body, others, existing = null) {
  const b = body || {};
  const errors = [];
  const kind = existing?.kind ?? (b.kind === 'single' ? 'single' : 'collection');
  const singular = existing?.singular ?? b.singular;
  if (!SLUG_RE.test(singular || '')) errors.push({ field: 'singular', message: 'use lowercase letters, numbers and dashes, starting with a letter' });
  const plural = kind === 'single' ? singular : b.plural;
  if (!SLUG_RE.test(plural || '')) errors.push({ field: 'plural', message: 'use lowercase letters, numbers and dashes, starting with a letter' });

  const taken = new Set(others.flatMap((o) => [o.singular, o.plural]));
  if (!existing && taken.has(singular)) errors.push({ field: 'singular', message: 'name is already used by another content type' });
  if (taken.has(plural)) errors.push({ field: 'plural', message: 'name is already used by another content type' });
  if (singular === 'admin' || plural === 'admin') errors.push({ field: 'singular', message: '"admin" is reserved' });

  const names = new Set();
  const fields = [];
  for (const raw of Array.isArray(b.fields) ? b.fields : []) {
    const f = { name: raw?.name, type: raw?.type };
    const label = f.name || '(unnamed field)';
    if (!NAME_RE.test(f.name || '') || RESERVED.includes(f.name)) { errors.push({ field: label, message: 'invalid or reserved field name' }); continue; }
    if (names.has(f.name)) { errors.push({ field: label, message: 'duplicate field name' }); continue; }
    names.add(f.name);
    if (!FIELD_TYPES.includes(f.type)) { errors.push({ field: label, message: 'unknown field type' }); continue; }
    if (raw.required) f.required = true;
    if (raw.unique && [...TEXTY, 'number', 'enumeration'].includes(f.type)) f.unique = true;
    if ([...TEXTY, 'number'].includes(f.type)) {
      for (const k of ['min', 'max']) {
        if (raw[k] === '' || raw[k] == null) continue;
        const n = Number(raw[k]);
        if (Number.isNaN(n)) errors.push({ field: label, message: `${k} must be a number` });
        else f[k] = n;
      }
    }
    if (TEXTY.includes(f.type) && raw.pattern) {
      try { new RegExp(raw.pattern); f.pattern = raw.pattern; } catch { errors.push({ field: label, message: 'pattern is not a valid regular expression' }); }
    }
    if (f.type === 'enumeration') {
      const list = Array.isArray(raw.enum) ? raw.enum : [];
      f.enum = list.map((s) => String(s).trim()).filter(Boolean);
      if (!f.enum.length) errors.push({ field: label, message: 'add at least one enumeration value' });
    }
    if (f.type === 'media') f.multiple = !!raw.multiple;
    if (f.type === 'relation') {
      f.relation = raw.relation === 'many' ? 'many' : 'one';
      f.target = raw.target;
      if (f.target !== singular && !others.some((o) => o.uid === f.target)) errors.push({ field: label, message: 'relation target does not exist' });
    }
    fields.push(f);
  }
  if (errors.length) throw new HttpError(400, 'Invalid content type', errors);
  return {
    uid: singular, singular, plural, kind,
    draftPublish: b.draftPublish ?? existing?.draftPublish ?? true,
    fields,
  };
}

/* ---------- entry validation ---------- */

function mediaHostAllowed(host) {
  const list = (process.env.MEDIA_ALLOWED_HOSTS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  return !list.length || list.some((a) => host === a || host.endsWith('.' + a));
}

function normMedia(m) {
  const o = typeof m === 'string' ? { url: m } : m;
  if (!o || typeof o.url !== 'string') throw new Error('must be a URL or an object with a "url"');
  let u;
  try { u = new URL(o.url); } catch { throw new Error('must be a valid URL'); }
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('must be an http(s) URL');
  if (!mediaHostAllowed(u.hostname.toLowerCase())) throw new Error(`host ${u.hostname} is not allowed`);
  return { url: o.url, alt: o.alt ?? '', width: o.width ?? null, height: o.height ?? null };
}

function coerce(f, v) {
  switch (f.type) {
    case 'string': case 'text': case 'richtext': case 'email': {
      if (typeof v !== 'string') throw new Error('must be text');
      if (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new Error('must be a valid email');
      if (f.min != null && v.length < f.min) throw new Error(`must be at least ${f.min} characters`);
      if (f.max != null && v.length > f.max) throw new Error(`must be at most ${f.max} characters`);
      if (f.pattern && !new RegExp(f.pattern).test(v)) throw new Error('does not match the required pattern');
      return v;
    }
    case 'number': {
      const n = typeof v === 'number' ? v : Number(v);
      if (!Number.isFinite(n)) throw new Error('must be a number');
      if (f.min != null && n < f.min) throw new Error(`must be at least ${f.min}`);
      if (f.max != null && n > f.max) throw new Error(`must be at most ${f.max}`);
      return n;
    }
    case 'boolean':
      if (typeof v === 'boolean') return v;
      if (v === 'true') return true;
      if (v === 'false') return false;
      throw new Error('must be true or false');
    case 'date':
      if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) throw new Error('must be a date like 2025-01-31');
      return v;
    case 'datetime': {
      const t = Date.parse(v);
      if (Number.isNaN(t)) throw new Error('must be a valid date and time');
      return new Date(t).toISOString();
    }
    case 'enumeration':
      if (!f.enum.includes(v)) throw new Error(`must be one of: ${f.enum.join(', ')}`);
      return v;
    case 'media': {
      const out = (f.multiple ? (Array.isArray(v) ? v : [v]) : [v]).map(normMedia);
      return f.multiple ? out : out[0];
    }
    case 'json':
      return v;
    case 'relation': {
      const toId = (x) => {
        const n = Number(x !== null && typeof x === 'object' ? x.id : x);
        if (!Number.isInteger(n)) throw new Error('contains an invalid id');
        return n;
      };
      return f.relation === 'many' ? (Array.isArray(v) ? v : [v]).map(toId) : toId(v);
    }
    default:
      throw new Error('unsupported field type');
  }
}

export function validateEntry(ct, input, partial = false) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'Request body must contain a "data" object');
  }
  const data = {};
  const errors = [];
  for (const f of ct.fields) {
    const v = input[f.name];
    if (v === undefined && partial) continue;
    if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length && f.type !== 'json')) {
      if (f.required) errors.push({ field: f.name, message: 'is required' });
      else if (v !== undefined) data[f.name] = f.type === 'relation' && f.relation === 'many' ? [] : null;
      continue;
    }
    try { data[f.name] = coerce(f, v); } catch (e) { errors.push({ field: f.name, message: e.message }); }
  }
  if (errors.length) throw new HttpError(400, 'Validation failed', errors);
  return data;
}

const BASE = '/cms-api';

export const getToken = () => (typeof window !== 'undefined' ? localStorage.getItem('cms_token') : null);
export const setToken = (t) => localStorage.setItem('cms_token', t);
export const clearToken = () => localStorage.removeItem('cms_token');

// params: flat object, e.g. { 'pagination[page]': 2, 'filters[title][$containsi]': 'hi' }
export async function api(path, { method = 'GET', body, params } = {}) {
  const token = getToken();
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const url = BASE + path + (params ? `?${new URLSearchParams(params)}` : '');
  const res = await fetch(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  if (res.status === 401 && !path.startsWith('/admin/login')) {
    clearToken();
    window.location.href = '/login';
    throw new Error('Your session expired. Log in again.');
  }
  const json = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(json?.error?.message || res.statusText);
    err.details = json?.error?.details;
    throw err;
  }
  return json;
}

export const FIELD_TYPES = [
  ['string', 'Short text'], ['text', 'Long text'], ['richtext', 'Rich text'], ['email', 'Email'],
  ['number', 'Number'], ['boolean', 'Yes / no'], ['date', 'Date'], ['datetime', 'Date and time'],
  ['enumeration', 'Choice list'], ['media', 'Media URL'], ['json', 'JSON'], ['relation', 'Relation'],
];

// Which field best represents an entry in lists and relation pickers
export const titleField = (ct) =>
  ct?.fields.find((f) => ['string', 'email'].includes(f.type))?.name;

'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { api, titleField } from '@/lib/api';
import { useAdmin } from '@/components/AdminShell';
import ErrorBanner from '@/components/ErrorBanner';

const SHOWN = ['string', 'email', 'number', 'boolean', 'date', 'datetime', 'enumeration'];
const cell = (f, v) => {
  if (v == null || v === '') return '–';
  if (f.type === 'boolean') return v ? 'Yes' : 'No';
  if (f.type === 'datetime') return new Date(v).toLocaleString();
  return String(v);
};

export default function EntryList() {
  const { uid } = useParams();
  const router = useRouter();
  const { types } = useAdmin();
  const ct = types.find((t) => t.uid === uid);
  const [res, setRes] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState('');
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (!ct || ct.kind === 'single') return;
    const params = { 'pagination[page]': page, 'pagination[pageSize]': 20, sort: 'updatedAt:desc' };
    const tf = titleField(ct);
    if (applied && tf) params[`filters[${tf}][$containsi]`] = applied;
    try { setRes(await api(`/admin/content/${uid}`, { params })); setError(null); } catch (e) { setError(e); }
  }, [ct, uid, page, applied]);

  useEffect(() => { if (ct?.kind === 'single') router.replace(`/content/${uid}/single`); }, [ct, uid, router]);
  useEffect(() => { load(); }, [load]);

  async function remove(id) {
    if (!confirm('Delete this entry? This cannot be undone.')) return;
    try { await api(`/admin/content/${uid}/${id}`, { method: 'DELETE' }); load(); } catch (e) { setError(e); }
  }

  if (!ct) return <div className="empty">This content type does not exist.</div>;
  const cols = ct.fields.filter((f) => SHOWN.includes(f.type)).slice(0, 3);
  const tf = titleField(ct);

  return (
    <>
      <div className="head">
        <div><h1>{ct.plural}</h1><p>{res ? `${res.meta.pagination.total} entries` : 'Loading…'}</p></div>
        <Link className="btn primary" href={`/content/${uid}/new`}>Create new entry</Link>
      </div>
      <ErrorBanner error={error} />
      {tf && (
        <form className="row" style={{ marginBottom: 14 }} onSubmit={(e) => { e.preventDefault(); setPage(1); setApplied(search); }}>
          <input type="text" style={{ maxWidth: 320 }} placeholder={`Search by ${tf}`} value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search" />
          <button>Search</button>
        </form>
      )}
      {res && res.data.length === 0 ? (
        <div className="empty">{applied ? 'No entries match that search.' : `No ${ct.plural} yet. Create the first one.`}</div>
      ) : res && (
        <table>
          <thead>
            <tr><th>ID</th>{cols.map((c) => <th key={c.name}>{c.name}</th>)}{ct.draftPublish && <th>Status</th>}<th>Updated</th><th /></tr>
          </thead>
          <tbody>
            {res.data.map((e) => (
              <tr key={e.id}>
                <td><Link href={`/content/${uid}/${e.id}`}>#{e.id}</Link></td>
                {cols.map((c) => <td key={c.name}>{cell(c, e[c.name])}</td>)}
                {ct.draftPublish && <td><span className={`badge ${e.publishedAt ? 'pub' : ''}`}>{e.publishedAt ? 'Published' : 'Draft'}</span></td>}
                <td>{new Date(e.updatedAt).toLocaleDateString()}</td>
                <td className="actions">
                  <Link href={`/content/${uid}/${e.id}`}>Edit</Link>{' '}
                  <button className="link danger" onClick={() => remove(e.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {res && res.meta.pagination.pageCount > 1 && (
        <div className="pager">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          Page {page} of {res.meta.pagination.pageCount}
          <button disabled={page >= res.meta.pagination.pageCount} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </>
  );
}

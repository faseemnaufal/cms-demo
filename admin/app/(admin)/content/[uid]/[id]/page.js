'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAdmin } from '@/components/AdminShell';
import ErrorBanner from '@/components/ErrorBanner';
import FieldInput from '@/components/FieldInput';

const emptyValue = (f) =>
  f.type === 'boolean' ? false
  : f.type === 'relation' && f.relation === 'many' ? []
  : f.type === 'media' && f.multiple ? []
  : '';

function toForm(ct, entry) {
  const form = {};
  for (const f of ct.fields) {
    const v = entry?.[f.name];
    if (v == null) form[f.name] = emptyValue(f);
    else if (f.type === 'json') form[f.name] = JSON.stringify(v, null, 2);
    else form[f.name] = v;
  }
  return form;
}

function fromForm(ct, form) {
  const data = {};
  for (const f of ct.fields) {
    let v = form[f.name];
    if (f.type === 'json') {
      if (typeof v === 'string' && v.trim()) {
        try { v = JSON.parse(v); } catch { throw Object.assign(new Error('Validation failed'), { details: [{ field: f.name, message: 'is not valid JSON' }] }); }
      } else v = '';
    } else if (f.type === 'media') {
      v = f.multiple ? v.filter((m) => m.url) : (v?.url ? v : '');
    }
    data[f.name] = v;
  }
  return data;
}

export default function EntryEditor() {
  const { uid, id } = useParams();
  const router = useRouter();
  const { types } = useAdmin();
  const ct = types.find((t) => t.uid === uid);
  const isNew = id === 'new';
  const isSingle = ct?.kind === 'single';
  const [entry, setEntry] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!ct) return;
    setForm(null);
    if (isNew) { setEntry(null); setForm(toForm(ct, null)); return; }
    api(isSingle ? `/admin/content/${uid}/single` : `/admin/content/${uid}/${id}`)
      .then((r) => { setEntry(r.data); setForm(toForm(ct, r.data)); })
      .catch((e) => {
        if (isSingle && e.message === 'Entry not found') setForm(toForm(ct, null));
        else setError(e);
      });
  }, [ct?.uid, id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save(publish) {
    setError(null); setNotice('');
    let data;
    try { data = fromForm(ct, form); } catch (e) { setError(e); return; }
    setBusy(true);
    try {
      let res;
      if (isSingle) res = await api(`/admin/content/${uid}/single`, { method: 'PUT', body: { data } });
      else if (isNew) res = await api(`/admin/content/${uid}`, { method: 'POST', body: { data } });
      else res = await api(`/admin/content/${uid}/${id}`, { method: 'PUT', body: { data } });
      let saved = res.data;
      if (publish) saved = (await api(`/admin/content/${uid}/${saved.id}/publish`, { method: 'POST' })).data;
      if (isNew) { router.replace(`/content/${uid}/${saved.id}`); return; }
      setEntry(saved); setForm(toForm(ct, saved));
      setNotice(publish ? 'Published' : 'Saved');
    } catch (e) { setError(e); }
    setBusy(false);
  }

  async function setPublished(on) {
    setBusy(true); setError(null); setNotice('');
    try {
      const r = await api(`/admin/content/${uid}/${entry.id}/${on ? 'publish' : 'unpublish'}`, { method: 'POST' });
      setEntry(r.data); setNotice(on ? 'Published' : 'Unpublished');
    } catch (e) { setError(e); }
    setBusy(false);
  }

  async function remove() {
    if (!confirm('Delete this entry? This cannot be undone.')) return;
    try { await api(`/admin/content/${uid}/${entry.id}`, { method: 'DELETE' }); router.replace(`/content/${uid}`); } catch (e) { setError(e); }
  }

  if (!ct) return <div className="empty">This content type does not exist.</div>;
  const fieldErrors = Object.fromEntries((error?.details || []).map((d) => [d.field, d.message]));
  const published = !!entry?.publishedAt;

  return (
    <>
      <div className="head">
        <div>
          <h1>{isSingle ? ct.singular : isNew ? `New ${ct.singular}` : `${ct.singular} #${id}`}</h1>
          {!isSingle && <p><Link href={`/content/${uid}`}>Back to {ct.plural}</Link></p>}
        </div>
        {ct.draftPublish && entry && <span className={`badge ${published ? 'pub' : ''}`}>{published ? 'Published' : 'Draft'}</span>}
      </div>
      <ErrorBanner error={error} />
      {notice && <div className="banner ok" role="status">{notice}</div>}
      {!form ? null : (
        <>
          <div className="panel">
            {ct.fields.length === 0 && <p>This content type has no fields yet. Add some in the content type settings.</p>}
            {ct.fields.map((f) => (
              <FieldInput key={f.name} field={f} value={form[f.name]} error={fieldErrors[f.name]}
                onChange={(v) => setForm({ ...form, [f.name]: v })} />
            ))}
          </div>
          <div className="row">
            <button className="primary" disabled={busy} onClick={() => save(false)}>Save</button>
            {ct.draftPublish && <button disabled={busy} onClick={() => save(true)}>Save and publish</button>}
            {ct.draftPublish && entry && published && <button disabled={busy} onClick={() => setPublished(false)}>Unpublish</button>}
            {entry && !isSingle && <button className="danger" style={{ marginLeft: 'auto' }} onClick={remove}>Delete</button>}
          </div>
        </>
      )}
    </>
  );
}

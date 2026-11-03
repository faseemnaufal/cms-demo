'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api, FIELD_TYPES } from '@/lib/api';
import { useAdmin } from '@/components/AdminShell';
import ErrorBanner from '@/components/ErrorBanner';

const blankField = () => ({ name: '', type: 'string', required: false, unique: false, min: '', max: '', pattern: '', enumText: '', relation: 'one', target: '', multiple: false });
const TEXTY = ['string', 'text', 'richtext', 'email'];

const fromApi = (ct) => ({
  singular: ct.singular, plural: ct.plural, kind: ct.kind, draftPublish: ct.draftPublish,
  fields: ct.fields.map((f) => ({ ...blankField(), ...f, enumText: (f.enum || []).join(', ') })),
});

export default function Builder() {
  const { uid } = useParams();
  const router = useRouter();
  const { types, reloadTypes, user } = useAdmin();
  const isNew = uid === 'new';
  const [def, setDef] = useState({ singular: '', plural: '', kind: 'collection', draftPublish: true, fields: [] });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (user.role !== 'admin') router.replace('/'); }, [user, router]);
  useEffect(() => {
    if (isNew) return;
    const ct = types.find((t) => t.uid === uid);
    if (ct) setDef(fromApi(ct));
  }, [uid, isNew, types]);

  const setField = (i, patch) => setDef({ ...def, fields: def.fields.map((f, j) => (j === i ? { ...f, ...patch } : f)) });
  const move = (i, d) => {
    const fields = [...def.fields];
    const j = i + d;
    if (j < 0 || j >= fields.length) return;
    [fields[i], fields[j]] = [fields[j], fields[i]];
    setDef({ ...def, fields });
  };

  async function save() {
    setBusy(true); setError(null);
    const body = {
      ...def,
      fields: def.fields.map(({ enumText, ...f }) => ({ ...f, enum: enumText.split(',') })),
    };
    try {
      await api(isNew ? '/admin/content-types' : `/admin/content-types/${uid}`, { method: isNew ? 'POST' : 'PUT', body });
      await reloadTypes();
      router.push('/content-types');
    } catch (e) { setError(e); setBusy(false); }
  }

  async function remove() {
    if (!confirm(`Delete "${def.singular}" and ALL of its entries? This cannot be undone.`)) return;
    try { await api(`/admin/content-types/${uid}`, { method: 'DELETE' }); await reloadTypes(); router.push('/content-types'); }
    catch (e) { setError(e); }
  }

  const relationTargets = [...types.filter((t) => t.uid !== uid), { uid: def.singular || uid, singular: `${def.singular || 'this type'} (itself)` }];

  return (
    <>
      <div className="head"><div><h1>{isNew ? 'New content type' : `Edit ${def.singular}`}</h1></div></div>
      <ErrorBanner error={error} />
      <div className="panel">
        <div className="grid2">
          <div className="field">
            <label htmlFor="sg">Singular name <small>{isNew ? 'e.g. article' : 'cannot be changed'}</small></label>
            <input id="sg" type="text" value={def.singular} disabled={!isNew}
              onChange={(e) => setDef({ ...def, singular: e.target.value, ...(def.kind === 'single' ? { plural: e.target.value } : {}) })} />
          </div>
          {def.kind === 'collection' && (
            <div className="field">
              <label htmlFor="pl">Plural name <small>used in the API path, e.g. articles</small></label>
              <input id="pl" type="text" value={def.plural} onChange={(e) => setDef({ ...def, plural: e.target.value })} />
            </div>
          )}
        </div>
        <div className="grid2">
          <div className="field">
            <label htmlFor="kd">Kind</label>
            <select id="kd" value={def.kind} disabled={!isNew} onChange={(e) => setDef({ ...def, kind: e.target.value, plural: e.target.value === 'single' ? def.singular : def.plural })}>
              <option value="collection">Collection (many entries)</option>
              <option value="single">Single type (one entry, like a homepage)</option>
            </select>
          </div>
          <div className="field">
            <label>Publishing</label>
            <div className="checks"><label><input type="checkbox" checked={def.draftPublish} onChange={(e) => setDef({ ...def, draftPublish: e.target.checked })} />Enable draft and publish</label></div>
          </div>
        </div>
      </div>

      <h2 style={{ fontSize: 18 }}>Fields</h2>
      {def.fields.length === 0 && <div className="empty" style={{ marginBottom: 12 }}>No fields yet.</div>}
      {def.fields.map((f, i) => (
        <div className="fieldrow" key={i}>
          <div className="top">
            <div><label>Name</label><input type="text" value={f.name} onChange={(e) => setField(i, { name: e.target.value })} /></div>
            <div><label>Type</label>
              <select value={f.type} onChange={(e) => setField(i, { type: e.target.value })}>
                {FIELD_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div className="row">
              <button type="button" onClick={() => move(i, -1)} aria-label="Move up">Up</button>
              <button type="button" onClick={() => move(i, 1)} aria-label="Move down">Down</button>
              <button type="button" className="danger" onClick={() => setDef({ ...def, fields: def.fields.filter((_, j) => j !== i) })}>Remove</button>
            </div>
          </div>
          <div className="checks" style={{ marginBottom: 10 }}>
            <label><input type="checkbox" checked={f.required} onChange={(e) => setField(i, { required: e.target.checked })} />Required</label>
            {[...TEXTY, 'number', 'enumeration'].includes(f.type) && (
              <label><input type="checkbox" checked={f.unique} onChange={(e) => setField(i, { unique: e.target.checked })} />Unique</label>
            )}
            {f.type === 'media' && (
              <label><input type="checkbox" checked={f.multiple} onChange={(e) => setField(i, { multiple: e.target.checked })} />Allow several URLs</label>
            )}
          </div>
          {[...TEXTY, 'number'].includes(f.type) && (
            <div className="grid2">
              <div><label>{f.type === 'number' ? 'Minimum value' : 'Minimum length'}</label><input type="number" value={f.min ?? ''} onChange={(e) => setField(i, { min: e.target.value })} /></div>
              <div><label>{f.type === 'number' ? 'Maximum value' : 'Maximum length'}</label><input type="number" value={f.max ?? ''} onChange={(e) => setField(i, { max: e.target.value })} /></div>
            </div>
          )}
          {TEXTY.includes(f.type) && (
            <div style={{ marginTop: 10 }}><label>Pattern <small>optional regular expression</small></label><input type="text" value={f.pattern ?? ''} onChange={(e) => setField(i, { pattern: e.target.value })} /></div>
          )}
          {f.type === 'enumeration' && (
            <div><label>Values <small>separate with commas</small></label><input type="text" value={f.enumText} onChange={(e) => setField(i, { enumText: e.target.value })} /></div>
          )}
          {f.type === 'relation' && (
            <div className="grid2">
              <div><label>Points to</label>
                <select value={f.target || ''} onChange={(e) => setField(i, { target: e.target.value })}>
                  <option value="">Choose a content type</option>
                  {relationTargets.map((t) => <option key={t.uid} value={t.uid}>{t.singular}</option>)}
                </select>
              </div>
              <div><label>Cardinality</label>
                <select value={f.relation} onChange={(e) => setField(i, { relation: e.target.value })}>
                  <option value="one">One entry</option><option value="many">Many entries</option>
                </select>
              </div>
            </div>
          )}
        </div>
      ))}
      <div className="row" style={{ marginBottom: 24 }}>
        <button type="button" onClick={() => setDef({ ...def, fields: [...def.fields, blankField()] })}>Add field</button>
      </div>
      <div className="row">
        <button className="primary" disabled={busy} onClick={save}>Save content type</button>
        {!isNew && <button className="danger" style={{ marginLeft: 'auto' }} onClick={remove}>Delete content type</button>}
      </div>
    </>
  );
}

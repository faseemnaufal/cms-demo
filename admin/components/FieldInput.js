'use client';
import { useEffect, useState } from 'react';
import { api, titleField } from '@/lib/api';
import { useAdmin } from '@/components/AdminShell';

const toLocalInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

function RelationPicker({ field, value, onChange }) {
  const { types } = useAdmin();
  const target = types.find((t) => t.uid === field.target);
  const [options, setOptions] = useState([]);
  useEffect(() => {
    if (!target) return;
    api(`/admin/content/${target.uid}`, { params: { 'pagination[pageSize]': 100 } })
      .then((r) => setOptions(r.data)).catch(() => {});
  }, [target?.uid]);
  const tf = titleField(target);
  const label = (o) => (tf && o[tf]) || `#${o.id}`;
  if (!target) return <em>Target content type "{field.target}" was deleted.</em>;

  if (field.relation === 'many') {
    const sel = (value || []).map(Number);
    const toggle = (id) => onChange(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
    return (
      <div className="checks" style={{ flexDirection: 'column', gap: 6 }}>
        {options.length === 0 && <em>No {target.plural} yet.</em>}
        {options.map((o) => (
          <label key={o.id}><input type="checkbox" checked={sel.includes(o.id)} onChange={() => toggle(o.id)} />{label(o)}</label>
        ))}
      </div>
    );
  }
  return (
    <select value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}>
      <option value="">None</option>
      {options.map((o) => <option key={o.id} value={o.id}>{label(o)}</option>)}
    </select>
  );
}

function MediaRow({ item, onChange, onRemove }) {
  return (
    <div className="row" style={{ marginBottom: 6, flexWrap: 'nowrap' }}>
      <input type="url" placeholder="https://your-space.digitaloceanspaces.com/image.jpg" value={item?.url || ''}
        onChange={(e) => onChange({ ...item, url: e.target.value })} />
      <input type="text" placeholder="Alt text" value={item?.alt || ''} style={{ maxWidth: 220 }}
        onChange={(e) => onChange({ ...item, alt: e.target.value })} />
      {onRemove && <button type="button" className="danger" onClick={onRemove}>Remove</button>}
    </div>
  );
}

export default function FieldInput({ field, value, onChange, error }) {
  const id = `f-${field.name}`;
  let input;
  switch (field.type) {
    case 'string': input = <input id={id} type="text" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />; break;
    case 'email': input = <input id={id} type="email" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />; break;
    case 'text': input = <textarea id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />; break;
    case 'richtext': input = <textarea id={id} style={{ minHeight: 220 }} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />; break;
    case 'number': input = <input id={id} type="number" step="any" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />; break;
    case 'boolean':
      input = <label style={{ fontWeight: 400 }}><input id={id} type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} /> Yes</label>;
      break;
    case 'date': input = <input id={id} type="date" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />; break;
    case 'datetime':
      input = <input id={id} type="datetime-local" value={toLocalInput(value)}
        onChange={(e) => onChange(e.target.value ? new Date(e.target.value).toISOString() : '')} />;
      break;
    case 'enumeration':
      input = (
        <select id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
          <option value="">None</option>
          {field.enum.map((v) => <option key={v} value={v}>{v}</option>)}
        </select>
      );
      break;
    case 'media':
      if (field.multiple) {
        const items = Array.isArray(value) ? value : [];
        input = (
          <div>
            {items.map((it, i) => (
              <MediaRow key={i} item={it} onChange={(n) => onChange(items.map((x, j) => (j === i ? n : x)))}
                onRemove={() => onChange(items.filter((_, j) => j !== i))} />
            ))}
            <button type="button" onClick={() => onChange([...items, { url: '', alt: '' }])}>Add media URL</button>
          </div>
        );
      } else {
        input = <MediaRow item={value || { url: '', alt: '' }} onChange={onChange} />;
      }
      break;
    case 'json': input = <textarea id={id} className="mono" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />; break;
    case 'relation': input = <RelationPicker field={field} value={value} onChange={onChange} />; break;
    default: input = null;
  }
  return (
    <div className="field">
      <label htmlFor={id}>
        {field.name}{field.required && ' *'}{' '}
        <small>{field.type === 'media' ? 'media URL' : field.type}</small>
      </label>
      {input}
      {error && <div className="err">{error}</div>}
    </div>
  );
}

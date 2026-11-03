'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAdmin } from '@/components/AdminShell';
import ErrorBanner from '@/components/ErrorBanner';

export default function Tokens() {
  const { user } = useAdmin();
  const router = useRouter();
  const [list, setList] = useState([]);
  const [name, setName] = useState('');
  const [type, setType] = useState('read-only');
  const [created, setCreated] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(() => api('/admin/tokens').then((r) => setList(r.data)).catch(setError), []);
  useEffect(() => { if (user.role !== 'admin') router.replace('/'); else load(); }, [user, router, load]);

  async function create(e) {
    e.preventDefault(); setError(null);
    try { const r = await api('/admin/tokens', { method: 'POST', body: { name, type } }); setCreated(r.data); setName(''); load(); }
    catch (err) { setError(err); }
  }
  async function remove(id) {
    if (!confirm('Delete this token? Apps using it will lose access.')) return;
    await api(`/admin/tokens/${id}`, { method: 'DELETE' }); load();
  }

  return (
    <>
      <div className="head"><div><h1>API tokens</h1><p>Send a token as <code>Authorization: Bearer TOKEN</code> when calling <code>/api/*</code>.</p></div></div>
      <ErrorBanner error={error} />
      {created && (
        <div className="banner ok">Token created. Copy it now, because it will not be shown again.
          <code className="token">{created.token}</code>
        </div>
      )}
      <form className="panel row" onSubmit={create}>
        <div style={{ flex: 1, minWidth: 200 }}><label htmlFor="tn">Name</label><input id="tn" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Website frontend" required /></div>
        <div><label htmlFor="tt">Access</label>
          <select id="tt" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="read-only">Read-only</option><option value="full-access">Full access</option>
          </select>
        </div>
        <button className="primary" style={{ alignSelf: 'flex-end' }}>Create token</button>
      </form>
      {list.length === 0 ? <div className="empty">No tokens yet.</div> : (
        <table>
          <thead><tr><th>Name</th><th>Access</th><th>Created</th><th /></tr></thead>
          <tbody>
            {list.map((t) => (
              <tr key={t.id}><td>{t.name}</td><td>{t.type}</td><td>{new Date(t.createdAt).toLocaleDateString()}</td>
                <td className="actions"><button className="link danger" onClick={() => remove(t.id)}>Delete</button></td></tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

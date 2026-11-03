'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAdmin } from '@/components/AdminShell';
import ErrorBanner from '@/components/ErrorBanner';

export default function Users() {
  const { user } = useAdmin();
  const router = useRouter();
  const [list, setList] = useState([]);
  const [f, setF] = useState({ email: '', name: '', password: '', role: 'editor' });
  const [error, setError] = useState(null);

  const load = useCallback(() => api('/admin/users').then((r) => setList(r.data)).catch(setError), []);
  useEffect(() => { if (user.role !== 'admin') router.replace('/'); else load(); }, [user, router, load]);

  async function create(e) {
    e.preventDefault(); setError(null);
    try { await api('/admin/users', { method: 'POST', body: f }); setF({ email: '', name: '', password: '', role: 'editor' }); load(); }
    catch (err) { setError(err); }
  }
  async function remove(id) {
    if (!confirm('Delete this user?')) return;
    try { await api(`/admin/users/${id}`, { method: 'DELETE' }); load(); } catch (err) { setError(err); }
  }
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <>
      <div className="head"><div><h1>Users</h1><p>Editors manage content. Admins also manage content types, tokens and users.</p></div></div>
      <ErrorBanner error={error} />
      <form className="panel" onSubmit={create}>
        <div className="grid2">
          <div className="field"><label htmlFor="ue">Email</label><input id="ue" type="email" value={f.email} onChange={set('email')} required /></div>
          <div className="field"><label htmlFor="un">Name</label><input id="un" type="text" value={f.name} onChange={set('name')} /></div>
          <div className="field"><label htmlFor="up">Password <small>8 characters or more</small></label><input id="up" type="password" value={f.password} onChange={set('password')} required minLength={8} /></div>
          <div className="field"><label htmlFor="ur">Role</label>
            <select id="ur" value={f.role} onChange={set('role')}><option value="editor">Editor</option><option value="admin">Admin</option></select>
          </div>
        </div>
        <button className="primary">Add user</button>
      </form>
      <table>
        <thead><tr><th>Email</th><th>Name</th><th>Role</th><th /></tr></thead>
        <tbody>
          {list.map((u) => (
            <tr key={u.id}><td>{u.email}</td><td>{u.name || '–'}</td><td>{u.role}</td>
              <td className="actions">{u.id !== user.id && <button className="link danger" onClick={() => remove(u.id)}>Delete</button>}</td></tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { api, clearToken, getToken } from '@/lib/api';

const Ctx = createContext(null);
export const useAdmin = () => useContext(Ctx);

export default function AdminShell({ children }) {
  const router = useRouter();
  const path = usePathname();
  const [user, setUser] = useState(null);
  const [types, setTypes] = useState([]);
  const [error, setError] = useState('');

  const reloadTypes = useCallback(async () => {
    const { data } = await api('/admin/content-types');
    setTypes(data);
  }, []);

  useEffect(() => {
    if (!getToken()) { router.replace('/login'); return; }
    Promise.all([api('/admin/me'), reloadTypes()])
      .then(([me]) => setUser(me.user))
      .catch((e) => setError(e.message));
  }, [router, reloadTypes]);

  if (error) return <div className="main"><div className="banner error">{error}</div></div>;
  if (!user) return null;

  const link = (href, label) => (
    <Link href={href} className={path === href || path.startsWith(href + '/') ? 'active' : ''}>{label}</Link>
  );

  return (
    <Ctx.Provider value={{ user, types, reloadTypes }}>
      <div className="shell">
        <nav className="nav" aria-label="Main">
          <h1>CMS Admin</h1>
          {link('/', 'Home')}
          <h2>Content</h2>
          {types.length === 0 && <span style={{ padding: '4px 10px', fontSize: 13 }}>No content types yet</span>}
          {types.map((t) => link(`/content/${t.uid}`, t.kind === 'single' ? t.singular : t.plural))}
          {user.role === 'admin' && (
            <>
              <h2>Settings</h2>
              {link('/content-types', 'Content types')}
              {link('/tokens', 'API tokens')}
              {link('/users', 'Users')}
            </>
          )}
          <div className="who">
            {user.email}<br />
            <button onClick={() => { clearToken(); router.replace('/login'); }}>Log out</button>
          </div>
        </nav>
        <main className="main">{children}</main>
      </div>
    </Ctx.Provider>
  );
}

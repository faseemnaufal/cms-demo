'use client';
import Link from 'next/link';
import { useAdmin } from '@/components/AdminShell';

export default function Home() {
  const { types, user } = useAdmin();
  return (
    <>
      <div className="head"><div><h1>Welcome back</h1><p>Pick a content type to manage its entries.</p></div></div>
      {types.length === 0 ? (
        <div className="empty">
          <p>You have no content types yet.</p>
          {user.role === 'admin'
            ? <Link className="btn primary" href="/content-types/new">Create your first content type</Link>
            : <p>Ask an admin to create one.</p>}
        </div>
      ) : (
        <table>
          <thead><tr><th>Content type</th><th>Kind</th><th>Fields</th></tr></thead>
          <tbody>
            {types.map((t) => (
              <tr key={t.uid}>
                <td><Link href={`/content/${t.uid}`}>{t.kind === 'single' ? t.singular : t.plural}</Link></td>
                <td>{t.kind === 'single' ? 'Single type' : 'Collection'}</td>
                <td>{t.fields.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

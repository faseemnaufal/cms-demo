'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAdmin } from '@/components/AdminShell';

export default function ContentTypes() {
  const { types, user } = useAdmin();
  const router = useRouter();
  useEffect(() => { if (user.role !== 'admin') router.replace('/'); }, [user, router]);
  return (
    <>
      <div className="head">
        <div><h1>Content types</h1><p>Define the shape of your content. Changes apply instantly, with no migration.</p></div>
        <Link className="btn primary" href="/content-types/new">Create content type</Link>
      </div>
      {types.length === 0 ? (
        <div className="empty">No content types yet. Create one to start adding content.</div>
      ) : (
        <table>
          <thead><tr><th>Name</th><th>Kind</th><th>API path</th><th>Fields</th><th /></tr></thead>
          <tbody>
            {types.map((t) => (
              <tr key={t.uid}>
                <td>{t.singular}</td>
                <td>{t.kind === 'single' ? 'Single type' : 'Collection'}</td>
                <td className="mono">/api/{t.kind === 'single' ? t.singular : t.plural}</td>
                <td>{t.fields.length}</td>
                <td className="actions"><Link href={`/content-types/${t.uid}`}>Edit</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

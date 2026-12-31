import Link from 'next/link';
import { cookies } from 'next/headers';
import { getCatalog, getNewsFeed } from '@/lib/catalog';
import { loadState, store, persistenceMode } from '@/lib/store';
import AdminPanel from '@/components/admin';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Admin — Movie Discovery' };

export default async function AdminPage() {
  await loadState();
  const token = cookies().get('mdw_session')?.value;
  const userId = token ? store.sessions[token] : null;
  const user = store.users.find((u) => u.id === userId);

  if (!user || user.role !== 'admin') {
    return (
      <div className="pt-10 max-w-lg mx-auto text-center">
        <h1 className="font-display text-3xl">This area isn&apos;t available</h1>
        <p className="opacity-70 mt-2">
          {user
            ? 'Your account does not have access to this area.'
            : 'Please sign in to continue.'}
        </p>
        {!user && (
          <Link href="/login?next=/admin" className="btn-primary mt-5 inline-flex">Sign in</Link>
        )}
      </div>
    );
  }

  const [movies, news] = await Promise.all([getCatalog(), getNewsFeed()]);
  const allNews = [...news, ...movies.flatMap((m) => m.news || [])]
    .filter((n, i, arr) => arr.findIndex((x) => x.id === n.id) === i);

  return (
    <div className="pt-8">
      <h1 className="font-display text-3xl">Admin panel</h1>
      <p className="opacity-70 mt-1">
        Edit trivia, verify news and fix wrong data. Edits persist through the API
        ({persistenceMode() === 'postgresql' ? 'PostgreSQL' : 'in-memory for this instance — add DATABASE_URL for durable storage'})
        and reflect on movie pages immediately.
      </p>
      <div className="mt-6"><AdminPanel movies={movies} news={allNews} /></div>
    </div>
  );
}

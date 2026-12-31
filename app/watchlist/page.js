import Link from 'next/link';
import { cookies } from 'next/headers';
import { getCatalog } from '@/lib/catalog';
import { loadState, store } from '@/lib/store';
import { MovieCard, EmptyState } from '@/components/ui';
import { LogoutButton } from '@/components/client';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'My List — Movie Discovery' };

export default async function WatchlistPage() {
  await loadState();
  const token = cookies().get('mdw_session')?.value;
  const userId = token ? store.sessions[token] : null;
  const user = store.users.find((u) => u.id === userId);

  if (!user) {
    return (
      <div className="pt-10 max-w-lg mx-auto text-center">
        <h1 className="font-display text-3xl">My List</h1>
        <p className="opacity-70 mt-2">Log in to see your watchlist, ratings, reminders and alerts.</p>
        <Link href="/login" className="btn-primary mt-5 inline-flex">Log in (demo pre-filled)</Link>
      </div>
    );
  }

  const catalog = await getCatalog();
  const byId = new Map(catalog.map((m) => [m.id, m]));
  const watchlist = (store.watchlist[user.id] || []).map((id) => byId.get(id)).filter(Boolean);
  const reminders = (store.reminders[user.id] || []).map((id) => byId.get(id)).filter(Boolean);
  const ratings = Object.entries(store.ratings[user.id] || {})
    .map(([id, stars]) => ({ movie: byId.get(id), stars })).filter((r) => r.movie);
  const alerts = store.alerts[user.id] || [];

  return (
    <div className="pt-8">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="font-display text-3xl">My List</h1>
        <span className="text-sm opacity-70">{user.name} · {user.email} · {user.role}</span>
        <span className="ml-auto"><LogoutButton /></span>
      </div>

      <section className="mt-8" aria-label="Watchlist">
        <h2 className="font-display text-2xl">Watchlist</h2>
        {watchlist.length === 0 ? (
          <div className="mt-4"><EmptyState title="Nothing saved yet" body="Open any film and tap “+ Watchlist”." /></div>
        ) : (
          <div className="mt-4 flex flex-wrap gap-5">{watchlist.map((m) => <MovieCard key={m.id} movie={m} />)}</div>
        )}
      </section>

      <div className="grid md:grid-cols-3 gap-6 mt-10">
        <section className="card p-5" aria-label="Reminders">
          <h2 className="font-display text-xl">Release reminders</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {reminders.length === 0 && <li className="opacity-60">No reminders set.</li>}
            {reminders.map((m) => (
              <li key={m.id}><Link href={`/movie/${m.id}`} className="font-semibold hover:text-amber">{m.title}</Link>
                <span className="opacity-60"> · {m.releaseDate}</span></li>
            ))}
          </ul>
        </section>
        <section className="card p-5" aria-label="Your ratings">
          <h2 className="font-display text-xl">Your ratings</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {ratings.length === 0 && <li className="opacity-60">No ratings yet.</li>}
            {ratings.map(({ movie, stars }) => (
              <li key={movie.id}><Link href={`/movie/${movie.id}`} className="font-semibold hover:text-amber">{movie.title}</Link>
                <span className="text-amber"> {'★'.repeat(stars)}{'☆'.repeat(5 - stars)}</span></li>
            ))}
          </ul>
        </section>
        <section className="card p-5" aria-label="Alerts">
          <h2 className="font-display text-xl">Alerts</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {alerts.length === 0 && <li className="opacity-60">No trailer / OTT alerts set.</li>}
            {alerts.map((a, i) => (
              <li key={i}>
                <Link href={`/movie/${a.movieId}`} className="font-semibold hover:text-amber">{byId.get(a.movieId)?.title || a.movieId}</Link>
                <span className="opacity-60"> · {a.type === 'trailer' ? 'new trailer' : 'arrives on OTT'}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

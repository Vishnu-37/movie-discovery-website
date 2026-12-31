'use client';
// Homepage rows, filtered by the visitor's saved language/OTT
// preferences (localStorage) and capped at HOME_ROW_LIMIT with a
// "View all" link. Candidate films arrive with India provider data
// already enriched server-side, so OTT filtering is real, not guessed.
import Link from 'next/link';
import { MovieCard } from './ui';
import { usePreferences } from './preferences';
import { filterByPreferences } from '@/lib/preferences';
import { HOME_ROW_LIMIT } from '@/lib/config';

function Row({ title, href, movies, emptyNote }) {
  const shown = movies.slice(0, HOME_ROW_LIMIT);
  return (
    <section className="mt-10" aria-label={title}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-display text-2xl">{title}</h2>
        <Link href={href} className="text-sm font-semibold text-amber hover:underline">View all</Link>
      </div>
      {shown.length === 0 ? (
        <p className="card p-5 text-sm mt-4" role="status">{emptyNote}</p>
      ) : (
        <div className="mt-4 flex gap-6 overflow-x-auto px-1 py-3 no-scrollbar">
          {shown.map((m) => <MovieCard key={m.id} movie={m} />)}
        </div>
      )}
    </section>
  );
}

export function HomeRows({ trending, theatres, ott, coming }) {
  const [prefs, ready] = usePreferences();
  const hasPrefs = prefs.languages.length > 0 || prefs.ott.length > 0;
  // Before prefs load (first paint) show unfiltered rows; filtering then
  // applies from localStorage without a server round-trip.
  const apply = (movies, { ottFilter = true } = {}) => {
    if (!ready || !hasPrefs) return movies;
    return filterByPreferences(movies, ottFilter ? prefs : { languages: prefs.languages, ott: [] });
  };
  const emptyNote = 'No films match your preferences here yet — try Reset above to show everything.';
  return (
    <div>
      {ready && hasPrefs && (
        <p className="text-sm opacity-70 mt-6" role="status">
          Filtered by your preferences ({[prefs.languages.join(', '), prefs.ott.join(', ')].filter(Boolean).join(' · ')}).
        </p>
      )}
      <Row title="Trending" href="/library" movies={apply(trending)} emptyNote={emptyNote} />
      <Row title="Now in theatres" href="/where-to-watch" movies={apply(theatres, { ottFilter: false })} emptyNote={emptyNote} />
      <Row title="New on OTT" href="/where-to-watch" movies={apply(ott)} emptyNote={emptyNote} />
      <Row title="Coming soon" href="/upcoming" movies={apply(coming, { ottFilter: false })} emptyNote={emptyNote} />
    </div>
  );
}

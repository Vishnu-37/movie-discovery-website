import Link from 'next/link';
import { getCatalog, getNewsFeed, dataMode, enrichProviders } from '@/lib/catalog';
import { SampleBadge, formatDateTime } from '@/components/ui';
import { HomeRows } from '@/components/home-rows';
import { PreferencesPicker } from '@/components/preferences';
import { groupMoviesByLanguage } from '@/lib/languages';
import { SearchInput } from '@/components/search-input';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [movies, news] = await Promise.all([getCatalog(), getNewsFeed()]);
  // Pinned title (Irandu Vaanam in live TMDB mode) always leads Trending
  // and the hero; the rest rank by trending score. No pin in sample mode.
  // Candidates per row (more than the 10 shown, so preference filtering
  // still fills rows). India provider data is enriched server-side
  // (cached) so OTT filtering/logos are checked data, never guessed.
  const trendingAll = [...movies]
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || (b.trendingScore || 0) - (a.trendingScore || 0))
    .slice(0, 30);
  const theatresAll = movies.filter((m) => m.status === 'now-playing').slice(0, 30);
  const ottAll = movies.filter((m) => m.ottNew).slice(0, 30);
  const comingAll = movies.filter((m) => m.status === 'upcoming')
    .sort((a, b) => String(a.releaseDate || '9999').localeCompare(String(b.releaseDate || '9999')))
    .slice(0, 30);
  const unique = [...new Map(
    [...trendingAll, ...theatresAll, ...ottAll, ...comingAll].map((m) => [m.id, m])
  ).values()];
  const enriched = new Map((await enrichProviders(unique)).map((m) => [m.id, m]));
  const pick = (list) => list.map((m) => enriched.get(m.id) || m);
  const trending = pick(trendingAll);
  const theatres = pick(theatresAll);
  const ott = pick(ottAll);
  const coming = pick(comingAll);
  const slate2027 = movies.filter((m) => m.slate2027);
  const languageSections = groupMoviesByLanguage(movies).slice(0, 6);
  const hero = trending[0];

  return (
    <div>
      <section className="relative mt-6 overflow-hidden rounded-lg border border-line" aria-label="Featured film">
        <div className="absolute inset-0" style={{ background: 'linear-gradient(120deg,#24122E,#3E2250 60%,#7A4D00)' }} aria-hidden="true" />
        <div className="relative p-6 sm:p-10 text-white max-w-2xl">
          <p className="text-xs uppercase tracking-[0.25em] text-amber-soft font-bold">From early cinema to upcoming releases</p>
          <h1 className="font-display text-4xl sm:text-5xl mt-3 leading-tight">Every film. Every era. One place to discover.</h1>
          <p className="mt-3 text-white/85">
            Trending now, in theatres, new on OTT and coming soon — with honest, sourced data
            {dataMode() === 'sample' ? ' (labelled sample catalogue until TMDB is connected)' : ' from TMDB'}.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/library" className="btn-primary">Browse the library</Link>
            <Link href="/upcoming" className="btn-ghost !border-white/50 text-white">Upcoming releases</Link>
          </div>
          {hero && (
            <p className="mt-6 text-sm text-white/80">
              Trending #1: <Link href={`/movie/${hero.id}`} className="font-bold underline">{hero.title}</Link> ({hero.year})
              {hero.sample && <SampleBadge className="ml-2" />}
            </p>
          )}
        </div>
      </section>

      <form action="/library" method="get" className="mt-6 flex gap-3" role="search">
        <label className="sr-only" htmlFor="home-search">Search films, cast, genres</label>
        <SearchInput id="home-search" name="q" className="input flex-1" placeholder="Search films, actors, genres, decades…" />
        <button type="submit" className="btn-primary">Search</button>
      </form>

      <PreferencesPicker />

      <section className="mt-6 card p-6 flex flex-wrap items-center gap-4 justify-between" aria-label="What should I watch tonight">
        <div>
          <h2 className="font-display text-2xl">🍿 What should I watch tonight?</h2>
          <p className="text-sm opacity-70 mt-1">Mood + language + time + platform → 3 films, with reasons.</p>
        </div>
        <Link href="/tonight" className="btn-primary">Pick for me</Link>
      </section>

      <HomeRows trending={trending} theatres={theatres} ott={ott} coming={coming} />

      <section className="mt-10 card p-6 flex flex-wrap items-center gap-4 justify-between" aria-label="2027 release slate">
        <div>
          <h2 className="font-display text-2xl">🎬 2027 Release Slate</h2>
          <p className="text-sm opacity-70 mt-1">
            {slate2027.length} announced 2027 film{slate2027.length === 1 ? '' : 's'}
            {dataMode() === 'sample' ? ' in the labelled sample catalogue' : ' on TMDB'}, month by month with countdowns and trailers.
          </p>
        </div>
        <Link href="/upcoming#slate-2027" className="btn-primary">View the 2027 slate</Link>
      </section>

      <section className="mt-6 card p-6" aria-label="Films by language">
        <div className="flex flex-wrap items-center gap-4 justify-between">
          <div>
            <h2 className="font-display text-2xl">Films by language</h2>
            <p className="text-sm opacity-70 mt-1">
              Separate lists for each language — jump straight to yours.
            </p>
          </div>
          <Link href="/languages" className="btn-primary">Browse languages</Link>
        </div>
        <p className="mt-4 flex flex-wrap gap-2">
          {languageSections.map((s) => (
            <Link
              key={s.language}
              href={`/languages#language-${s.language.toLowerCase()}`}
              className="chip !py-1.5 !px-3 text-xs font-semibold hover:border-amber"
            >
              {`${s.language} · ${s.count}`}
            </Link>
          ))}
          <Link href="/people" className="chip !py-1.5 !px-3 text-xs font-semibold hover:border-amber">
            👥 People to follow
          </Link>
        </p>
      </section>

      {news.length > 0 && (
      <section className="mt-12" aria-label="Latest official updates">
        <h2 className="font-display text-2xl">Latest official updates</h2>
        <p className="text-sm opacity-70 mt-1">Official studio, distributor and verified sources only — each with link and timestamp.</p>
        <div className="mt-4 grid sm:grid-cols-2 gap-4">
          {news.map((n) => (
            <article key={n.id} className="card p-5">
              <a href={n.url} className="font-semibold hover:text-amber">{n.title}</a>
              <p className="text-xs opacity-70 mt-2">
                {n.source} · {formatDateTime(n.timestamp)} · {n.verified ? 'Verified' : 'Awaiting verification'}
                {n.sample && <SampleBadge className="ml-2" />}
              </p>
              {n.movieId && (
                <Link href={`/movie/${n.movieId}`} className="text-sm font-semibold text-amber mt-2 inline-block">
                  View film →
                </Link>
              )}
            </article>
          ))}
        </div>
      </section>
      )}
    </div>
  );
}

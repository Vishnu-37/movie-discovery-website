import Link from 'next/link';
import { getEras, dataMode } from '@/lib/catalog';
import { MovieCard, SampleBadge, EmptyState, RatingLabel } from '@/components/ui';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Browse by era — Movie Discovery' };

export default async function ErasPage() {
  const groups = await getEras();
  const sample = dataMode() === 'sample';
  return (
    <div className="pt-8">
      <h1 className="font-display text-3xl">
        Browse by era {sample && <SampleBadge className="align-middle ml-2" />}
      </h1>
      <p className="opacity-70 mt-1">
        Films by decade, from early cinema to today
        {sample
          ? ' — from the labelled sample catalogue until TMDB is connected.'
          : ' — most-voted films of each decade on TMDB.'}
      </p>
      {groups.length > 0 && (
        <nav aria-label="Decades" className="mt-5 flex flex-wrap gap-2">
          {groups.map((g) => (
            <a key={g.decade} href={`#era-${g.decade}`}
              className="chip !py-1.5 !px-3 text-xs font-semibold hover:border-amber">
              {g.label}
            </a>
          ))}
        </nav>
      )}
      {groups.length === 0 ? (
        <div className="mt-6">
          <EmptyState title="No era data yet" body="Decade highlights appear once the catalogue loads." />
        </div>
      ) : groups.map((group) => (
        <section key={group.decade} id={`era-${group.decade}`}
          className="mt-12 scroll-mt-24" aria-label={`${group.label} films`}>
          <h2 className="font-display text-3xl">{group.label}</h2>
          <p className="text-sm opacity-70 mt-1">
            {group.highlight && (
              <>Highlight: <Link href={`/movie/${group.highlight.id}`} className="font-semibold text-amber hover:underline">
                {group.highlight.title}</Link> ({group.highlight.year})
                {' · '}<RatingLabel movie={group.highlight} /></>
            )}
            {group.topGenres.length > 0 && <> · Defining genres here: {group.topGenres.join(', ')}</>}
            {' · '}
            <Link href={`/library?decade=${group.decade}`} className="font-semibold text-amber hover:underline">
              View all {group.label} in Library
            </Link>
          </p>
          <div className="movies mt-4">
            {group.movies.map((m) => <MovieCard key={m.id} movie={m} />)}
          </div>
        </section>
      ))}
    </div>
  );
}

import Link from 'next/link';
import { getCatalog, dataMode } from '@/lib/catalog';
import { Poster, SampleBadge, EmptyState, formatDate } from '@/components/ui';
import { Countdown, MovieActions } from '@/components/client';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Upcoming — Movie Discovery' };

export default async function UpcomingPage() {
  const movies = (await getCatalog())
    .filter((m) => m.status === 'upcoming')
    .sort((a, b) => String(a.releaseDate).localeCompare(String(b.releaseDate)));

  return (
    <div className="pt-8">
      <h1 className="font-display text-3xl">Upcoming releases {dataMode() === 'sample' && <SampleBadge className="align-middle ml-2" />}</h1>
      <p className="opacity-70 mt-1">
        Release calendar with countdowns. {dataMode() === 'sample'
          ? 'Dates below are sample placeholders — real dates come from TMDB and are never invented.'
          : 'Dates from TMDB.'}
      </p>
      {movies.length === 0 ? (
        <div className="mt-6"><EmptyState title="Nothing scheduled" body="No upcoming releases are listed right now." /></div>
      ) : (
        <div className="mt-6 space-y-4">
          {movies.map((m) => (
            <article key={m.id} className="card p-4 flex gap-4">
              <div className="w-24 sm:w-32 shrink-0"><Poster movie={m} /></div>
              <div className="min-w-0 flex-1">
                <Link href={`/movie/${m.id}`} className="font-display text-xl hover:text-amber">{m.title}</Link>
                {m.sample && <SampleBadge className="ml-2" />}
                <p className="text-sm mt-1">
                  <span className="font-semibold text-amber"><Countdown releaseDate={m.releaseDate} /></span>
                  <span className="opacity-70"> · {formatDate(m.releaseDate)}{m.sample ? ' (sample date)' : ''} · {m.language} · {m.genres.join(', ')}</span>
                </p>
                <p className="text-sm opacity-80 mt-2 line-clamp-2">{m.synopsis}</p>
                <p className="text-sm mt-2">
                  <span className="opacity-60">Cast:</span> {m.cast.map((c) => c.name).join(', ') || 'TBA'}
                  {m.crew.length > 0 && <><span className="opacity-60"> · Crew:</span> {m.crew.map((c) => `${c.name} (${c.job})`).join(', ')}</>}
                </p>
                <p className="text-sm mt-2">
                  {m.trailer?.youtubeId
                    ? <Link href={`/movie/${m.id}#trailer`} className="font-semibold text-amber">Watch official trailer →</Link>
                    : <span className="opacity-60">{m.trailer?.label || 'Trailer not announced yet.'}</span>}
                </p>
                <div className="mt-3"><MovieActions movieId={m.id} upcoming /></div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

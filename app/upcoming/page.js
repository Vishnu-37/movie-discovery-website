import Link from 'next/link';
import { getCatalog, dataMode } from '@/lib/catalog';
import { Poster, SampleBadge, EmptyState, ReleaseLabel, formatDate } from '@/components/ui';
import { TrailerButton } from '@/components/card-extras';
import { hasExactReleaseDate } from '@/lib/movie-display';
import { MovieActions, RemindMeButton } from '@/components/client';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Upcoming & 2027 Slate — Movie Discovery' };

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];

export default async function UpcomingPage() {
  const catalog = await getCatalog();
  const sample = dataMode() === 'sample';
  const byDateThenPopularity = (a, b) =>
    String(a.releaseDate || '9999').localeCompare(String(b.releaseDate || '9999')) ||
    (b.trendingScore || 0) - (a.trendingScore || 0);

  // Announced 2027 slate (TMDB discover in live mode; sample catalogue
  // 2027-dated titles, labelled, in sample mode).
  const slate = catalog.filter((m) => m.slate2027).sort(byDateThenPopularity);
  const slateByMonth = MONTHS
    .map((name, i) => ({
      name,
      movies: slate.filter((m) => Number(String(m.releaseDate || '').slice(5, 7)) === i + 1),
    }))
    .filter((g) => g.movies.length > 0);
  const slateUndated = slate.filter((m) => !m.releaseDate);

  // Near-term upcoming, excluding the 2027 slate shown separately below.
  const movies = catalog
    .filter((m) => m.status === 'upcoming' && !m.slate2027)
    .sort(byDateThenPopularity);

  return (
    <div className="pt-8">
      <h1 className="font-display text-3xl">Upcoming releases {sample && <SampleBadge className="align-middle ml-2" />}</h1>
      <p className="opacity-70 mt-1">
        Release calendar with countdowns. {sample
          ? 'Dates below are sample placeholders — real dates come from TMDB and are never invented.'
          : 'Dates from TMDB.'}{' '}
        <a href="#slate-2027" className="font-semibold text-amber hover:underline">
          Jump to the 2027 Release Slate ({slate.length} announced) ↓
        </a>
      </p>
      {movies.length === 0 ? (
        <div className="mt-6"><EmptyState title="Nothing scheduled" body="No near-term upcoming releases are listed right now — see the 2027 slate below." /></div>
      ) : (
        <div className="mt-6 space-y-4">
          {movies.map((m) => (
            <article key={m.id} className="card p-4 flex gap-4">
              <div className="w-24 sm:w-32 shrink-0"><Poster movie={m} /></div>
              <div className="min-w-0 flex-1">
                <Link href={`/movie/${m.id}`} className="font-display text-xl hover:text-amber">{m.title}</Link>
                {m.sample && <SampleBadge className="ml-2" />}
                <p className="text-sm mt-1">
                  <span className="font-semibold text-amber"><ReleaseLabel movie={m} /></span>
                  <span className="opacity-70"> · {m.language} · {m.genres.join(', ')}</span>
                </p>
                <p className="text-sm opacity-80 mt-2 line-clamp-2">{m.synopsis}</p>
                <p className="text-sm mt-2">
                  <span className="opacity-60">Cast:</span> {m.cast.map((c) => c.name).join(', ') || 'TBA'}
                  {m.crew.length > 0 && <><span className="opacity-60"> · Crew:</span> {m.crew.map((c) => `${c.name} (${c.job})`).join(', ')}</>}
                </p>
                <p className="text-sm mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <TrailerButton movie={m} className="font-semibold text-amber hover:underline" />
                  {hasExactReleaseDate(m) ? (
                    <a href={`/api/movies/${m.id}/calendar`} download className="font-semibold text-amber hover:underline"
                      aria-label={`Download a calendar reminder for ${m.title}'s release`}>
                      📅 Add to calendar (.ics)
                    </a>
                  ) : (
                    <span className="opacity-70">Date to be announced — calendar reminder once dated</span>
                  )}
                </p>
                <div className="mt-3"><MovieActions movieId={m.id} upcoming /></div>
              </div>
            </article>
          ))}
        </div>
      )}

      <section id="slate-2027" className="mt-14 scroll-mt-24" aria-label="2027 release slate">
        <h2 className="font-display text-3xl">🎬 2027 Release Slate — announced films {sample && <SampleBadge className="align-middle ml-2" />}</h2>
        <p className="opacity-70 mt-1">
          <strong>{`${slate.length} announced 2027 film${slate.length === 1 ? '' : 's'}`}</strong>
          {sample
            ? ' in the labelled sample catalogue. Connect TMDB to see the real announced 2027 slate — titles and dates are never invented.'
            : ' with 2027 release dates on TMDB, most popular first within each month. The slate updates from TMDB as new films are announced and dated.'}
        </p>
        {slate.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              title="No announced 2027 films yet"
              body={sample
                ? 'The sample catalogue has no 2027-dated titles right now. The live TMDB slate appears here once a TMDB key is connected.'
                : 'TMDB lists no dated 2027 releases right now. Check back — the slate refreshes from TMDB.'}
            />
          </div>
        ) : (
          <>
            {slateByMonth.map((group) => (
              <div key={group.name} className="mt-8">
                <h3 className="font-display text-xl">
                  {`${group.name} 2027`}{' '}
                  <span className="text-sm opacity-60">{`· ${group.movies.length} film${group.movies.length === 1 ? '' : 's'}`}</span>
                </h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {group.movies.map((m) => (
                    <article key={m.id} className="card p-3 flex gap-3">
                      <div className="w-16 shrink-0"><Poster movie={m} /></div>
                      <div className="min-w-0 flex-1">
                        <Link href={`/movie/${m.id}`} className="font-display text-base leading-tight hover:text-amber">{m.title}</Link>
                        {m.sample && <SampleBadge className="ml-2" />}
                        <p className="text-xs mt-1">
                          <span className="font-semibold text-amber"><ReleaseLabel movie={m} /></span>
                        </p>
                        <p className="text-xs opacity-70 mt-0.5">{m.language}{m.genres.length ? ` · ${m.genres.join(', ')}` : ''}</p>
                        <p className="mt-2 flex flex-wrap items-center gap-3">
                          <TrailerButton movie={m} compact />
                          <RemindMeButton movieId={m.id} movieTitle={m.title} />
                          {hasExactReleaseDate(m) && (
                            <a href={`/api/movies/${m.id}/calendar`} download
                              className="text-xs font-semibold text-amber hover:underline"
                              aria-label={`Download a calendar reminder for ${m.title}'s release`}>
                              📅 Add to calendar (.ics)
                            </a>
                          )}
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            ))}
            {slateUndated.length > 0 && (
              <div className="mt-8">
                <h3 className="font-display text-xl">2027 · date to be announced</h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {slateUndated.map((m) => (
                    <article key={m.id} className="card p-3 flex gap-3">
                      <div className="w-16 shrink-0"><Poster movie={m} /></div>
                      <div className="min-w-0 flex-1">
                        <Link href={`/movie/${m.id}`} className="font-display text-base leading-tight hover:text-amber">{m.title}</Link>
                        {m.sample && <SampleBadge className="ml-2" />}
                        <p className="text-xs opacity-70 mt-1">Announced for 2027 · Date to be announced · {m.language}</p>
                        <p className="mt-2 flex flex-wrap items-center gap-3">
                          <TrailerButton movie={m} compact />
                          <RemindMeButton movieId={m.id} movieTitle={m.title} />
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

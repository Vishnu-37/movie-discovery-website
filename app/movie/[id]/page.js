import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getMovie, getRelated } from '@/lib/catalog';
import { Poster, MovieCard, SampleBadge, Attribution, ChennaiTheatres, RatingLabel, ReleaseLabel, BookTickets, formatDate, formatDateTime } from '@/components/ui';
import { hasExactReleaseDate, isUnreleased } from '@/lib/movie-display';
import { MovieActions } from '@/components/client';
import { Reviews } from '@/components/reviews';
import { PosterGallery } from '@/components/poster-gallery';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  const movie = await getMovie(params.id);
  return { title: movie ? `${movie.title} (${movie.year}) — Movie Discovery` : 'Film not found' };
}

export default async function MoviePage({ params }) {
  const movie = await getMovie(params.id);
  if (!movie) notFound();
  const related = await getRelated(movie);
  const india = movie.providers?.IN || { stream: [], rent: [], buy: [] };

  return (
    <div className="pt-8">
      <div className="flex flex-col sm:flex-row gap-6">
        <div className="w-44 sm:w-56 shrink-0"><Poster movie={movie} /></div>
        <div className="min-w-0">
          <h1 className="font-display text-3xl sm:text-4xl">{movie.title} {movie.sample && <SampleBadge className="align-middle" />}</h1>
          <p className="opacity-70 mt-2">
            {movie.year} · {movie.language} · {movie.country}
            {movie.runtime ? ` · ${movie.runtime} min` : ''}
            {!isUnreleased(movie) && <> · <RatingLabel movie={movie} /></>}
          </p>
          <div className="flex flex-wrap gap-2 mt-3">
            {movie.genres.map((g) => <span key={g} className="chip">{g}</span>)}
            <span className="chip capitalize">{movie.status.replace('-', ' ')}</span>
            {isUnreleased(movie) && (
              <span className="chip !border-amber text-amber">
                <ReleaseLabel movie={movie} />
              </span>
            )}
          </div>
          <p className="mt-4 leading-relaxed">{movie.synopsis || 'Synopsis not available yet.'}</p>
          {movie.status === 'now-playing' && (
            <p className="mt-5"><BookTickets movie={movie} /></p>
          )}
          {isUnreleased(movie) && (
            <p className="mt-5 flex flex-wrap items-center gap-3">
              {hasExactReleaseDate(movie) ? (
                <a href={`/api/movies/${movie.id}/calendar`} download className="btn-ghost text-sm"
                  aria-label={`Download a calendar reminder for ${movie.title}'s release`}>
                  📅 Add to calendar (.ics)
                </a>
              ) : (
                <span className="text-sm opacity-70">📅 Calendar reminder available once the release date is announced.</span>
              )}
            </p>
          )}
          <div className="mt-5"><MovieActions movieId={movie.id} upcoming={isUnreleased(movie)} /></div>
        </div>
      </div>

      <section id="trailer" className="mt-10" aria-label="Trailer">
        <h2 className="font-display text-2xl">
          {movie.trailerVideoType === 'Teaser' ? 'Teaser' : 'Trailer'}
        </h2>
        {movie.trailer?.youtubeId ? (
          <>
            <div className="mt-4 aspect-video w-full max-w-3xl overflow-hidden rounded-2xl bg-black">
              <iframe
                className="h-full w-full"
                src={`https://www.youtube-nocookie.com/embed/${movie.trailer.youtubeId}`}
                title={`${movie.title} — official ${(movie.trailerVideoType || 'Trailer').toLowerCase()}`}
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
            {movie.trailer?.label && <p className="text-sm opacity-70 mt-2">{movie.trailer.label}</p>}
          </>
        ) : (
          <div className="card mt-4 p-6 max-w-3xl text-center" role="status">
            <p className="font-display text-lg">▶ Trailer</p>
            <p className="text-sm opacity-70 mt-1">
              {movie.trailer?.label || 'No official trailer listed on TMDB yet.'}
              {movie.sample && ' This is a labelled sample title — no fake video is embedded.'}
            </p>
          </div>
        )}
        {movie.trailer?.youtubeId && (
          <p className="text-xs opacity-60 mt-3">
            Official video via TMDB, embedded from YouTube (privacy-enhanced domain).
          </p>
        )}
      </section>

      <div className="grid md:grid-cols-2 gap-8 mt-10">
        <section aria-label="Cast and crew">
          <h2 className="font-display text-2xl">Cast & crew</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {movie.cast.length === 0 && <li className="opacity-60">Cast not announced yet.</li>}
            {movie.cast.map((c) => (
              <li key={c.name} className="flex justify-between gap-4 border-b border-black/5 dark:border-line pb-2">
                <span className="font-semibold">{c.name}</span><span className="opacity-60">{c.character}</span>
              </li>
            ))}
            {movie.crew.map((c) => (
              <li key={`${c.name}-${c.job}`} className="flex justify-between gap-4 border-b border-black/5 dark:border-line pb-2">
                <span className="font-semibold">{c.name}</span><span className="opacity-60">{c.job}</span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-label="Where to watch in India">
          <h2 className="font-display text-2xl">Where to watch (India)</h2>
          {movie.status === 'now-playing' && (
            <p className="mt-3 text-sm font-semibold text-amber">In theatres now — see Chennai theatres &amp; live showtimes below.</p>
          )}
          <dl className="mt-3 space-y-3 text-sm">
            {['stream', 'rent', 'buy'].map((kind) => (
              <div key={kind}>
                <dt className="label capitalize">{kind}</dt>
                <dd>{india[kind]?.length ? india[kind].join(', ') : <span className="opacity-50">Not available in India</span>}
                  {movie.sample && india[kind]?.length ? <SampleBadge className="ml-2" /> : null}</dd>
              </div>
            ))}
          </dl>
          <Link href="/where-to-watch" className="text-sm font-semibold text-amber mt-3 inline-block">All countries →</Link>
          <div className="mt-4"><Attribution /></div>
        </section>
      </div>

      {/* Official poster artwork from TMDB /images; hidden entirely when
          TMDB has none (including labelled sample titles). */}
      <PosterGallery title={movie.title} posters={movie.posters || []} backdrops={movie.backdrops || []} />

      <section className="mt-10" aria-label="Chennai theatres and live showtimes">
        <h2 className="font-display text-2xl">Chennai theatres &amp; live showtimes</h2>
        <ChennaiTheatres movie={movie} />
      </section>

      <Reviews movieId={movie.id} movieTitle={movie.title} />

      <section className="mt-10" aria-label="Trivia">
        <h2 className="font-display text-2xl">Trivia</h2>
        {movie.trivia.length === 0 ? (
          <p className="text-sm opacity-60 mt-2">No sourced trivia yet. Trivia is only published with a verifiable source.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {movie.trivia.map((t, i) => (
              <li key={i} className="card p-4 text-sm">
                {t.text}
                <span className="block mt-2 text-xs opacity-60">
                  Source: <a href={t.sourceUrl} className="underline" target="_blank" rel="noreferrer">{t.source}</a>
                  {t.sample && <SampleBadge className="ml-2" />}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-10" aria-label="News timeline">
        <h2 className="font-display text-2xl">News timeline</h2>
        {movie.news.length === 0 ? (
          <p className="text-sm opacity-60 mt-2">No official updates yet.</p>
        ) : (
          <ol className="mt-3 space-y-3 border-l-2 border-amber/40 pl-4">
            {movie.news.map((n) => (
              <li key={n.id} className="text-sm">
                <a href={n.url} className="font-semibold hover:text-amber">{n.title}</a>
                <span className="block text-xs opacity-60 mt-0.5">
                  {n.source} · {formatDateTime(n.timestamp)} · {n.verified ? 'Verified' : 'Awaiting verification'}
                  {n.sample && <SampleBadge className="ml-2" />}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {related.length > 0 && (
        <section className="mt-10" aria-label="Related films">
          <h2 className="font-display text-2xl">Related films</h2>
          <div className="mt-4 flex gap-4 overflow-x-auto pb-2 no-scrollbar">
            {related.map((m) => <MovieCard key={m.id} movie={m} />)}
          </div>
        </section>
      )}
    </div>
  );
}

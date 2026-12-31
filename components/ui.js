import Link from 'next/link';
import Image from 'next/image';
import { LIVE_SHOWTIMES_NOTE, liveShowtimeLinks } from '@/lib/chennai-theatres';
import { ratingLabel, releaseLabel, isUnreleased } from '@/lib/movie-display';
import { TrailerButton, WatchlistButton, OttLogos } from './card-extras';

export function SampleBadge({ className = '' }) {
  return (
    <span className={`inline-flex items-center text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber text-[#24122E] ${className}`}>
      Sample data
    </span>
  );
}

export function Poster({ movie, className = 'aspect-[2/3] w-full' }) {
  if (movie.posterUrl) {
    return (
      <div className={`relative overflow-hidden rounded-lg ${className}`}>
        <Image src={movie.posterUrl} alt={`${movie.title} poster`} fill sizes="(max-width:640px) 45vw, 220px" className="object-cover" loading="lazy" />
      </div>
    );
  }
  // Generated poster art for sample titles (no external images).
  return (
    <div
      className={`poster-art relative overflow-hidden rounded-lg flex flex-col justify-between p-3 text-white ${className}`}
      style={{ '--hue': movie.hue ?? 36 }}
      role="img"
      aria-label={`${movie.title} sample poster art`}
    >
      <span className="text-[10px] uppercase tracking-[0.2em] opacity-80">{movie.language}</span>
      <span>
        <span className="block font-bold text-lg leading-tight">{movie.title}</span>
        <span className="text-xs opacity-80">{movie.year} · {movie.genres?.[0]}</span>
      </span>
    </div>
  );
}

/**
 * TMDB rating with vote count ("★ 7.8 (1.2k votes)"), or
 * "Not enough ratings" below MIN_VOTES (lib/config.js).
 * Unreleased films show no rating at all.
 */
export function RatingLabel({ movie, className = '' }) {
  const label = ratingLabel(movie);
  if (!label) return null;
  return <span className={className}>{label}</span>;
}

/** Release date + countdown for unreleased films, or "Date to be announced". */
export function ReleaseLabel({ movie, className = '' }) {
  const label = releaseLabel(movie);
  if (!label) return null;
  return (
    <span className={className}>
      {label}{movie.sample && label !== 'Date to be announced' ? ' (sample date)' : ''}
    </span>
  );
}

/**
 * "🎟 Book tickets" for films now in theatres: BookMyShow (Chennai) and
 * District links (exact pages where verified, listings otherwise).
 * No showtimes are published or invented here.
 */
export function BookTickets({ movie, compact = false }) {
  if (movie.status !== 'now-playing') return null;
  const links = liveShowtimeLinks(movie);
  if (compact) {
    return (
      <span className="inline-flex flex-wrap gap-x-3 gap-y-1">
        <a href={links.bookMyShow} target="_blank" rel="noreferrer"
          className="text-xs font-bold text-amber hover:underline"
          aria-label={`Book tickets for ${movie.title} on BookMyShow (Chennai)`}>
          🎟 Book tickets
        </a>
        <a href={links.district} target="_blank" rel="noreferrer"
          className="text-xs font-semibold opacity-80 hover:text-amber hover:underline"
          aria-label={`Book tickets for ${movie.title} on District (Chennai)`}>
          District
        </a>
      </span>
    );
  }
  return (
    <span className="inline-flex flex-wrap gap-2">
      <a href={links.bookMyShow} target="_blank" rel="noreferrer" className="btn-primary text-sm"
        aria-label={`Book tickets for ${movie.title} on BookMyShow (Chennai)`}>
        🎟 Book tickets — BookMyShow
      </a>
      <a href={links.district} target="_blank" rel="noreferrer" className="btn-ghost text-sm"
        aria-label={`Book tickets for ${movie.title} on District (Chennai)`}>
        🎟 District
      </a>
    </span>
  );
}

export function MovieCard({ movie }) {
  const unreleased = isUnreleased(movie);
  return (
    <div className="movie-card group shrink-0 w-36 sm:w-44">
      <Link href={`/movie/${movie.id}`} className="block" aria-label={`${movie.title} (${movie.year || 'year TBA'})`}>
        <Poster movie={movie} />
        <div className="px-3 pt-2">
          <p className="font-semibold text-sm leading-tight group-hover:text-amber">{movie.title}</p>
          <p className="text-xs opacity-70 mt-0.5">
            {movie.year || 'Year TBA'} · {movie.language}
          </p>
          {unreleased ? (
            <p className="text-xs font-semibold text-amber mt-1"><ReleaseLabel movie={movie} /></p>
          ) : (
            <p className="text-xs opacity-80 mt-1"><RatingLabel movie={movie} /></p>
          )}
          {movie.matchedActor && (
            <p className="text-xs font-semibold text-amber mt-1">
              with {movie.matchedActor.name}
              {movie.matchedActor.character ? ` as ${movie.matchedActor.character}` : ''}
            </p>
          )}
          {movie.sample && <SampleBadge className="mt-1.5" />}
        </div>
      </Link>
      <div className="px-3 pb-3 pt-1.5 space-y-1.5">
        <OttLogos movie={movie} />
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <TrailerButton movie={movie} compact />
          <WatchlistButton movie={movie} />
        </p>
        <BookTickets movie={movie} compact />
      </div>
    </div>
  );
}

export function Section({ title, href, children }) {
  return (
    <section className="mt-10" aria-label={title}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-display text-2xl">{title}</h2>
        {href && <Link href={href} className="text-sm font-semibold text-amber hover:underline">View all</Link>}
      </div>
      <div className="mt-4 flex gap-6 overflow-x-auto px-1 py-3 no-scrollbar">{children}</div>
    </section>
  );
}

/**
 * Chennai theatres for a movie, with "Check live showtimes" buttons to
 * BookMyShow (Chennai) and District. No showtimes are published here —
 * live timings/booking live on those services. `compact` renders a
 * collapsed <details> list (Where to Watch); otherwise a card grid
 * (movie page).
 */
export function ChennaiTheatres({ movie, compact = false }) {
  const cinemas = movie.cinemas || [];
  if (cinemas.length === 0) return null;
  const links = liveShowtimeLinks(movie);
  const buttons = (
    <p className="mt-3 flex flex-wrap gap-2">
      <a
        href={links.bookMyShow}
        target="_blank"
        rel="noreferrer"
        className="btn-primary text-sm"
        aria-label={`Check live showtimes for ${movie.title} on BookMyShow (Chennai)`}
      >
        Check live showtimes on BookMyShow (Chennai)
      </a>
      <a
        href={links.district}
        target="_blank"
        rel="noreferrer"
        className="btn-ghost text-sm"
        aria-label={`Check live showtimes for ${movie.title} on District (Chennai)`}
      >
        Check live showtimes on District
      </a>
    </p>
  );
  const list = (
    <ul className={compact ? 'mt-2 space-y-2 text-sm' : 'mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4'}>
      {cinemas.map((c) => (
        <li key={c.name} className={compact ? '' : 'card p-4'}>
          <p className="font-semibold text-sm">
            {c.name}
            <span className="block text-xs font-normal opacity-70">{c.area}, Chennai</span>
          </p>
        </li>
      ))}
    </ul>
  );
  if (compact) {
    return (
      <details className="mt-3">
        <summary className="cursor-pointer text-sm font-semibold text-amber">
          Chennai theatres &amp; live showtimes
        </summary>
        <p className="mt-2 text-xs opacity-70">{LIVE_SHOWTIMES_NOTE}</p>
        {buttons}
        {list}
      </details>
    );
  }
  return (
    <div>
      <p className="mt-2 text-sm opacity-70">{LIVE_SHOWTIMES_NOTE}</p>
      {buttons}
      {list}
    </div>
  );
}

export function EmptyState({ title, body }) {
  return (
    <div className="card p-8 text-center" role="status">
      <p className="font-display text-xl">{title}</p>
      <p className="text-sm opacity-70 mt-2">{body}</p>
    </div>
  );
}

export function Attribution() {
  return (
    <p className="text-xs opacity-60 leading-relaxed">
      Movie data, posters, videos and watch-provider availability are provided by{' '}
      <a className="underline" href="https://www.themoviedb.org" target="_blank" rel="noreferrer">TMDB</a>;
      streaming availability data is provided by{' '}
      <a className="underline" href="https://www.justwatch.com" target="_blank" rel="noreferrer">JustWatch</a>.
      This product uses the TMDB API but is not endorsed or certified by TMDB.
    </p>
  );
}

export const formatDate = (iso) =>
  iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Date to be announced';
export const formatDateTime = (iso) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';

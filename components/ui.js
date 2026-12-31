import Link from 'next/link';
import Image from 'next/image';

export function SampleBadge({ className = '' }) {
  return (
    <span className={`inline-flex items-center text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber text-black ${className}`}>
      Sample data
    </span>
  );
}

export function Poster({ movie, className = 'aspect-[2/3] w-full' }) {
  if (movie.posterUrl) {
    return (
      <div className={`relative overflow-hidden rounded-xl ${className}`}>
        <Image src={movie.posterUrl} alt={`${movie.title} poster`} fill sizes="(max-width:640px) 45vw, 220px" className="object-cover" loading="lazy" />
      </div>
    );
  }
  // Generated poster art for sample titles (no external images).
  return (
    <div
      className={`poster-art relative overflow-hidden rounded-xl flex flex-col justify-between p-3 text-white ${className}`}
      style={{ '--hue': movie.hue ?? 36 }}
      role="img"
      aria-label={`${movie.title} sample poster art`}
    >
      <span className="text-[10px] uppercase tracking-[0.2em] opacity-80">{movie.language}</span>
      <span>
        <span className="block font-display text-lg leading-tight">{movie.title}</span>
        <span className="text-xs opacity-80">{movie.year} · {movie.genres?.[0]}</span>
      </span>
    </div>
  );
}

export function MovieCard({ movie }) {
  return (
    <Link href={`/movie/${movie.id}`} className="group block shrink-0 w-36 sm:w-44" aria-label={`${movie.title} (${movie.year})`}>
      <Poster movie={movie} />
      <div className="mt-2">
        <p className="font-semibold text-sm leading-tight group-hover:text-amber">{movie.title}</p>
        <p className="text-xs opacity-70 mt-0.5">
          {movie.year} · {movie.language}
          {movie.rating != null && <> · ★ {movie.rating.toFixed(1)}</>}
        </p>
        {movie.sample && <SampleBadge className="mt-1.5" />}
      </div>
    </Link>
  );
}

export function Section({ title, href, children }) {
  return (
    <section className="mt-10" aria-label={title}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-display text-2xl">{title}</h2>
        {href && <Link href={href} className="text-sm font-semibold text-amber hover:underline">View all</Link>}
      </div>
      <div className="mt-4 flex gap-4 overflow-x-auto pb-2 no-scrollbar">{children}</div>
    </section>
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
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Date TBA';
export const formatDateTime = (iso) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';

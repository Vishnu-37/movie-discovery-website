'use client';
// Client-side card extras: embedded trailer modal, watchlist toggle and
// OTT logos. Trailer/provider data is resolved lazily (only when a card
// nears the viewport) through our own API routes, so TMDB keys stay on
// the server and buttons/logos stay hidden when TMDB has no such data —
// no YouTube search links, no invented availability.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AUTH_CHANGED_EVENT } from './auth';

// --- shared lazy-fetch queue (max 4 at a time, cached per film) ----------
const cache = new Map();
let active = 0;
const queue = [];
function pump() {
  while (active < 4 && queue.length) {
    const job = queue.shift();
    active += 1;
    job().finally(() => { active -= 1; pump(); });
  }
}
function lazyFetch(key, url) {
  if (!cache.has(key)) {
    cache.set(key, new Promise((resolve) => {
      queue.push(async () => {
        try {
          const res = await fetch(url);
          resolve(res.ok ? await res.json().catch(() => null) : null);
        } catch { resolve(null); }
      });
      pump();
    }));
  }
  return cache.get(key);
}

function useNearViewport(ref, enabled) {
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!enabled || near) return undefined;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setNear(true); return undefined; }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setNear(true); observer.disconnect(); }
    }, { rootMargin: '240px' });
    observer.observe(el);
    return () => observer.disconnect();
  }, [enabled, near, ref]);
  return near;
}

// --- Trailer button + embedded player modal -------------------------------
export function TrailerButton({ movie, compact = false, className }) {
  const knownKey = movie.youtubeKey || movie.trailer?.youtubeId || null;
  const canCheck = Boolean(movie.tmdbId) && !movie.sample;
  const ref = useRef(null);
  const near = useNearViewport(ref, canCheck && !knownKey);
  const [video, setVideo] = useState(
    knownKey ? { youtubeKey: knownKey, videoType: movie.trailerVideoType || 'Trailer' } : undefined
  );
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!near || video !== undefined) return;
    let alive = true;
    lazyFetch(`trailer:${movie.id}`, `/api/movies/${movie.id}/trailer`)
      .then((data) => { if (alive) setVideo(data?.trailer || null); });
    return () => { alive = false; };
  }, [near, video, movie.id]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (!knownKey && !canCheck) return null; // sample / unknown: no button
  if (video === null) return null; // TMDB lists no video: button hidden
  const kind = (video?.videoType || movie.trailerVideoType || 'Trailer').toLowerCase();
  return (
    <span ref={ref} className="inline-flex">
      {video ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={className || 'text-xs font-semibold text-amber hover:underline'}
          aria-label={`Watch the ${kind} for ${movie.title}`}
        >
          {compact ? '▶ Trailer' : `▶ Watch ${kind}`}
        </button>
      ) : (
        <span className="text-xs opacity-0 select-none" aria-hidden="true">▶ Trailer</span>
      )}
      {open && video && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4"
          role="dialog" aria-modal="true" aria-label={`${movie.title} ${kind}`}
          onClick={() => setOpen(false)}
        >
          <div className="w-full max-w-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-4 pb-2 text-white">
              <p className="font-display text-lg truncate">{movie.title} — {kind}</p>
              <button type="button" onClick={() => setOpen(false)} className="btn-ghost !border-white/50 text-white" aria-label="Close trailer">
                ✕ Close
              </button>
            </div>
            <div className="aspect-video w-full overflow-hidden rounded-2xl bg-black">
              <iframe
                className="h-full w-full"
                src={`https://www.youtube-nocookie.com/embed/${video.youtubeKey}?autoplay=1&rel=0`}
                title={`${movie.title} — official ${kind}`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
            <p className="pt-2 text-xs text-white/70">Official video via TMDB · embedded from YouTube (privacy-enhanced domain).</p>
          </div>
        </div>
      )}
    </span>
  );
}

// --- Watchlist bookmark toggle --------------------------------------------
let mePromise = null;
function fetchMe() {
  if (!mePromise) {
    mePromise = fetch('/api/auth/me')
      .then((r) => (r.ok ? r.json() : { user: null }))
      .catch(() => ({ user: null }));
  }
  return mePromise;
}

export function WatchlistButton({ movie }) {
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => { fetchMe().then(setState); }, []);
  useEffect(() => {
    load();
    const onAuth = () => { mePromise = null; load(); };
    window.addEventListener(AUTH_CHANGED_EVENT, onAuth);
    return () => window.removeEventListener(AUTH_CHANGED_EVENT, onAuth);
  }, [load]);

  if (!state) return <span className="text-xs font-semibold opacity-40">🔖 Watchlist</span>;
  if (!state.user) {
    return (
      <a
        href={`/login?next=${encodeURIComponent(`/movie/${movie.id}`)}`}
        className="text-xs font-semibold opacity-70 hover:text-amber hover:opacity-100"
        aria-label={`Sign in to add ${movie.title} to your watchlist`}
        title="Sign in to save to watchlist"
      >
        🔖 Watchlist
      </a>
    );
  }
  const saved = (state.watchlist || []).includes(movie.id);
  const toggle = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/watchlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ movieId: movie.id }),
      });
      if (res.ok) {
        mePromise = null;
        setState(await fetchMe());
      }
    } catch { /* keep current state */ }
    setBusy(false);
  };
  return (
    <button
      type="button" onClick={toggle} disabled={busy} aria-pressed={saved}
      className={`text-xs font-semibold ${saved ? 'text-amber' : 'opacity-70 hover:text-amber hover:opacity-100'}`}
      aria-label={`${saved ? 'Remove' : 'Add'} ${movie.title} ${saved ? 'from' : 'to'} your watchlist`}
      title={saved ? 'In your watchlist' : 'Add to watchlist'}
    >
      {saved ? '🔖 Saved' : '🔖 Watchlist'}
    </button>
  );
}

// --- OTT platform logos (India, via TMDB/JustWatch) ------------------------
export function OttLogos({ movie, limit = 3 }) {
  const known = movie.providers?.IN?.streamProviders || null;
  const canCheck = Boolean(movie.tmdbId) && !movie.sample && !known;
  const ref = useRef(null);
  const near = useNearViewport(ref, canCheck);
  const [providers, setProviders] = useState(known);

  useEffect(() => {
    if (!near || providers) return;
    let alive = true;
    lazyFetch(`providers:${movie.id}`, `/api/movies/${movie.id}/providers`)
      .then((data) => { if (alive) setProviders(data?.providers?.IN?.streamProviders || []); });
    return () => { alive = false; };
  }, [near, providers, movie.id]);

  const sampleNames = movie.sample ? (movie.providers?.IN?.stream || []) : [];
  if (!providers?.length && !sampleNames.length) {
    return canCheck ? <span ref={ref} className="block" aria-hidden="true" /> : null;
  }
  return (
    <span ref={ref} className="flex flex-wrap items-center gap-1.5" aria-label="Streaming in India">
      {(providers || []).slice(0, limit).map((p) => (
        p.logoUrl ? (
          // Provider logos come from TMDB/JustWatch image CDN.
          // eslint-disable-next-line @next/next/no-img-element
          <img key={p.name} src={p.logoUrl} alt={p.name} title={`${p.name} (India, via JustWatch)`}
            width={22} height={22} loading="lazy" className="h-[22px] w-[22px] rounded-md object-cover" />
        ) : (
          <span key={p.name} className="chip !px-1.5 !py-0.5 text-[10px]">{p.name}</span>
        )
      ))}
      {sampleNames.slice(0, limit).map((name) => (
        <span key={name} className="chip !px-1.5 !py-0.5 text-[10px]">{name}</span>
      ))}
    </span>
  );
}

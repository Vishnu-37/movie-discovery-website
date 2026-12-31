// Server-side TMDB client. API keys are read from environment variables on
// the server only and are never sent to the browser. This module must only
// be imported from server components / route handlers.

import { chennaiTheatresFor } from './chennai-theatres';
import { pickBestVideo, withTrailer, youtubeWatchUrl } from './trailers';
import { pickPersonMatches, personCreditMovies, mergeMoviesById, normalizeName } from './search';
import { normalizeMovieImages, POSTER_LANGUAGE_PRIORITY } from './posters';

const BASE = 'https://api.themoviedb.org/3';
const IMG = 'https://image.tmdb.org/t/p';

// Pinned to the top of Home → Trending at the site owner's request
// (2026-12-31): "Irandu Vaanam" (2026), TMDB id 1318314.
export const PINNED_TMDB_ID = 1318314;

export const tmdbConfigured = () =>
  Boolean(process.env.TMDB_READ_ACCESS_TOKEN || process.env.TMDB_API_KEY);

async function tmdb(path, params = {}) {
  const url = new URL(BASE + path);
  Object.entries(params).forEach(([k, v]) => v != null && url.searchParams.set(k, v));
  const headers = { accept: 'application/json' };
  if (process.env.TMDB_READ_ACCESS_TOKEN) {
    headers.Authorization = `Bearer ${process.env.TMDB_READ_ACCESS_TOKEN}`;
  } else if (process.env.TMDB_API_KEY) {
    url.searchParams.set('api_key', process.env.TMDB_API_KEY);
  }
  const res = await fetch(url, { headers, next: { revalidate: 3600 } });
  if (!res.ok) throw new Error(`TMDB ${path} failed: ${res.status}`);
  return res.json();
}

const GENRES = {
  28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime',
  99: 'Documentary', 18: 'Drama', 10751: 'Family', 14: 'Fantasy', 36: 'History',
  27: 'Horror', 10402: 'Music', 9648: 'Mystery', 10749: 'Romance', 878: 'Sci-Fi',
  53: 'Thriller', 10752: 'War', 37: 'Western',
};
const LANGUAGES = { en: 'English', hi: 'Hindi', ta: 'Tamil', te: 'Telugu', ml: 'Malayalam', kn: 'Kannada', bn: 'Bengali', mr: 'Marathi', pa: 'Punjabi', ja: 'Japanese', fr: 'French', it: 'Italian', ko: 'Korean', es: 'Spanish', de: 'German', zh: 'Chinese', ru: 'Russian', ar: 'Arabic' };

export function normalizeListItem(m, status) {
  const year = m.release_date ? Number(m.release_date.slice(0, 4)) : null;
  // List items carry no trailer key (no per-film videos call for the
  // whole catalogue); cards resolve the real TMDB video lazily via
  // /api/movies/[id]/trailer and hide the button when none exists.
  return withTrailer({
    id: `tmdb-${m.id}`,
    tmdbId: m.id,
    title: m.title,
    year,
    releaseDate: m.release_date || null,
    decade: year ? Math.floor(year / 10) * 10 : null,
    genres: (m.genre_ids || []).map((g) => GENRES[g]).filter(Boolean),
    language: LANGUAGES[m.original_language] || m.original_language || 'Unknown',
    country: '—',
    rating: m.vote_average ? Math.round(m.vote_average * 10) / 10 : null,
    voteCount: m.vote_count != null ? Number(m.vote_count) : null,
    runtime: null,
    hue: (m.id * 47) % 360,
    posterUrl: m.poster_path ? `${IMG}/w500${m.poster_path}` : null,
    backdropUrl: m.backdrop_path ? `${IMG}/w1280${m.backdrop_path}` : null,
    status,
    ottNew: false,
    pinned: m.id === PINNED_TMDB_ID,
    trendingScore: Math.round(m.popularity || 0),
    synopsis: m.overview || '',
    cast: [],
    crew: [],
    trailer: { youtubeId: null, label: null },
    slate2027: year === 2027,
    providers: {},
    // Chennai theatre list for all movies; live showtimes link out to
    // BookMyShow / District (lib/chennai-theatres.js).
    cinemas: chennaiTheatresFor(),
    // Official artwork is only fetched on the detail page (fetchMovieImages).
    posters: [],
    backdrops: [],
    trivia: [],
    news: [],
    sample: false,
  });
}

export async function fetchCatalogFromTmdb() {
  // Announced 2027 slate: dated 2027 releases from TMDB discover,
  // most popular first, two pages (~40 films). Failure-tolerant: if the
  // slate fetch fails the rest of the catalogue still loads.
  const slateParams = {
    'primary_release_date.gte': '2027-01-01',
    'primary_release_date.lte': '2027-12-31',
    sort_by: 'popularity.desc',
    include_adult: 'false',
  };
  // Separate language lists (/languages): one popular page each for
  // Tamil, Telugu, Hindi, Malayalam and Kannada originals (released
  // films, so Library language filters match). Failure-tolerant.
  const languageParams = (code) => ({
    with_original_language: code,
    sort_by: 'popularity.desc',
    'vote_count.gte': 20,
    'primary_release_date.lte': new Date().toISOString().slice(0, 10),
    include_adult: 'false',
  });
  const [trending, nowPlaying, upcoming, topRated, discoverOld, slatePage1, slatePage2,
    langTa, langTe, langHi, langMl, langKn] = await Promise.all([
    tmdb('/trending/movie/week'),
    tmdb('/movie/now_playing', { region: 'IN' }),
    tmdb('/movie/upcoming', { region: 'IN' }),
    tmdb('/movie/top_rated'),
    tmdb('/discover/movie', { sort_by: 'vote_average.desc', 'vote_count.gte': 500, 'primary_release_date.lte': '1979-12-31' }),
    tmdb('/discover/movie', { ...slateParams, page: 1 }).catch(() => null),
    tmdb('/discover/movie', { ...slateParams, page: 2 }).catch(() => null),
    tmdb('/discover/movie', languageParams('ta')).catch(() => null),
    tmdb('/discover/movie', languageParams('te')).catch(() => null),
    tmdb('/discover/movie', languageParams('hi')).catch(() => null),
    tmdb('/discover/movie', languageParams('ml')).catch(() => null),
    tmdb('/discover/movie', languageParams('kn')).catch(() => null),
  ]);
  const byId = new Map();
  const add = (list, status, ottNew = false) =>
    (list?.results || []).forEach((m) => {
      const item = normalizeListItem(m, status);
      item.ottNew = ottNew;
      if (!byId.has(item.id)) byId.set(item.id, item);
      else if (item.slate2027) byId.get(item.id).slate2027 = true;
    });
  add(nowPlaying, 'now-playing');
  add(upcoming, 'upcoming');
  add(slatePage1, 'upcoming');
  add(slatePage2, 'upcoming');
  add(langTa, 'released');
  add(langTe, 'released');
  add(langHi, 'released');
  add(langMl, 'released');
  add(langKn, 'released');
  add(trending, 'released', true);
  add(topRated, 'released');
  add(discoverOld, 'released');

  // Guarantee the pinned title (Irandu Vaanam) is in the catalog even when
  // it appears in none of the lists above. If it is already present from a
  // list, keep that entry (and its status) and just ensure the pin flag.
  const pinnedId = `tmdb-${PINNED_TMDB_ID}`;
  if (byId.has(pinnedId)) {
    byId.get(pinnedId).pinned = true;
  } else {
    try {
      const detail = await tmdb(`/movie/${PINNED_TMDB_ID}`);
      const status =
        detail.release_date && detail.release_date > new Date().toISOString().slice(0, 10)
          ? 'upcoming'
          : 'released';
      const item = normalizeListItem(
        { ...detail, genre_ids: (detail.genres || []).map((g) => g.id) },
        status
      );
      item.genres = (detail.genres || []).map((g) => g.name);
      item.country = detail.production_countries?.[0]?.name || item.country;
      item.runtime = detail.runtime || null;
      item.pinned = true;
      byId.set(item.id, item);
    } catch {
      // Pinned lookup failed: serve the rest of the catalog rather than
      // breaking the home page. Trending simply has no pin this time.
    }
  }
  return [...byId.values()];
}

export async function fetchMovieFromTmdb(tmdbId) {
  const [detail, credits, videos, providers, recommendations, images] = await Promise.all([
    tmdb(`/movie/${tmdbId}`),
    tmdb(`/movie/${tmdbId}/credits`),
    tmdb(`/movie/${tmdbId}/videos`),
    tmdb(`/movie/${tmdbId}/watch/providers`),
    tmdb(`/movie/${tmdbId}/recommendations`),
    // Official posters/backdrops for the gallery; failure-tolerant so a
    // missing images payload never breaks the movie page.
    fetchMovieImages(tmdbId),
  ]);
  const base = normalizeListItem(
    { ...detail, genre_ids: (detail.genres || []).map((g) => g.id) },
    detail.release_date && detail.release_date > new Date().toISOString().slice(0, 10) ? 'upcoming' : 'released'
  );
  base.genres = (detail.genres || []).map((g) => g.name);
  base.country = detail.production_countries?.[0]?.name || '—';
  base.runtime = detail.runtime || null;
  base.cast = (credits.cast || []).slice(0, 12).map((c) => ({ name: c.name, character: c.character }));
  base.crew = (credits.crew || [])
    .filter((c) => ['Director', 'Writer', 'Screenplay', 'Producer'].includes(c.job))
    .slice(0, 8)
    .map((c) => ({ name: c.name, job: c.job }));
  // Best YouTube video TMDB lists for this film (official Trailer first,
  // then Trailer / Teaser / Clip — see pickBestVideo). Never invent a
  // video id: with no TMDB video there is simply no trailer button.
  const video = pickBestVideo(videos.results || []);
  if (video) {
    base.youtubeKey = video.key;
    base.trailerUrl = youtubeWatchUrl(video.key);
    base.trailerType = 'official';
    base.trailerVideoType = video.type || 'Trailer';
    base.trailer = { youtubeId: video.key, label: video.name, videoType: video.type || 'Trailer' };
  } else {
    base.trailer = { youtubeId: null, label: 'No official trailer listed on TMDB yet.' };
    Object.assign(base, withTrailer(base));
  }
  // Watch providers (data via JustWatch through TMDB — attribution shown in UI).
  base.providers = normalizeProviders(providers.results);
  base.related = (recommendations.results || []).slice(0, 6).map((m) => normalizeListItem(m, 'released'));
  // Official artwork released by the film's team, via TMDB /images.
  // Empty arrays when TMDB has none — the gallery section stays hidden
  // rather than showing invented posters.
  base.posters = images.posters;
  base.backdrops = images.backdrops;
  return base;
}


/** Normalize TMDB watch-provider results, keeping JustWatch logo paths. */
export function normalizeProviders(results) {
  const out = {};
  const detailed = (list) => (list || []).map((p) => ({
    name: p.provider_name,
    logoUrl: p.logo_path ? `${IMG}/w92${p.logo_path}` : null,
  }));
  for (const [code, data] of Object.entries(results || {})) {
    out[code] = {
      stream: (data.flatrate || []).map((p) => p.provider_name),
      rent: (data.rent || []).map((p) => p.provider_name),
      buy: (data.buy || []).map((p) => p.provider_name),
      streamProviders: detailed(data.flatrate),
      rentProviders: detailed(data.rent),
      buyProviders: detailed(data.buy),
      link: data.link || null,
    };
  }
  return out;
}

// --- Lazy per-film lookups (trailer / providers / runtime) ----------------
// Cards check these only when they scroll into view, through our own API
// routes, so the TMDB key stays server-side. Results (including "none")
// are cached in-memory; TMDB responses are also Next-fetch-cached.
const lookupCache = new Map();
const LOOKUP_TTL = 6 * 60 * 60 * 1000;

async function cachedLookup(key, loader) {
  const hit = lookupCache.get(key);
  if (hit && Date.now() - hit.at < LOOKUP_TTL) return hit.value;
  const value = await loader();
  lookupCache.set(key, { at: Date.now(), value });
  return value;
}

/** Best TMDB YouTube video for a film, or null when TMDB lists none. */
export async function fetchTrailerVideo(tmdbId) {
  if (!tmdbConfigured() || !tmdbId) return null;
  return cachedLookup(`trailer:${tmdbId}`, async () => {
    const data = await tmdb(`/movie/${tmdbId}/videos`);
    const video = pickBestVideo(data.results || []);
    return video
      ? { youtubeKey: video.key, videoType: video.type || 'Trailer', label: video.name || null, official: Boolean(video.official) }
      : null;
  });
}

/** India watch providers (stream/rent/buy with logos) for one film. */
export async function fetchIndiaProviders(tmdbId) {
  if (!tmdbConfigured() || !tmdbId) return null;
  return cachedLookup(`providers:${tmdbId}`, async () => {
    const data = await tmdb(`/movie/${tmdbId}/watch/providers`);
    const all = normalizeProviders(data.results);
    // IN key present (possibly empty) means "checked" — distinct from
    // unknown, so OTT filtering never claims unchecked films unavailable.
    return { IN: all.IN || { stream: [], rent: [], buy: [], streamProviders: [], rentProviders: [], buyProviders: [], link: null } };
  });
}

/** Runtime in minutes from TMDB detail, or null when unlisted. */
export async function fetchRuntime(tmdbId) {
  if (!tmdbConfigured() || !tmdbId) return null;
  return cachedLookup(`runtime:${tmdbId}`, async () => {
    const detail = await tmdb(`/movie/${tmdbId}`);
    return detail.runtime || null;
  });
}

/**
 * Official posters + backdrops for one film from TMDB /movie/{id}/images,
 * best-first (preferred languages, then votes — see lib/posters.js).
 * include_image_language is required or TMDB only returns artwork for the
 * request language; "null" asks for textless key art too. Cached, and
 * failure-tolerant: any error yields empty arrays, never fake artwork.
 */
export async function fetchMovieImages(tmdbId) {
  if (!tmdbConfigured() || !tmdbId) return { posters: [], backdrops: [] };
  try {
    return await cachedLookup(`images:${tmdbId}`, async () => {
      const data = await tmdb(`/movie/${tmdbId}/images`, {
        include_image_language: [...POSTER_LANGUAGE_PRIORITY, 'null'].join(','),
      });
      return normalizeMovieImages(data);
    });
  } catch {
    return { posters: [], backdrops: [] };
  }
}

async function inChunks(items, size, fn) {
  const out = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(...await Promise.all(items.slice(i, i + size).map(fn)));
  }
  return out;
}

/**
 * Enrich catalogue items with India provider data (for homepage OTT
 * filtering + card logos). Failure-tolerant per film; sample items and
 * items that already carry providers pass through untouched.
 */
export async function enrichProviders(movies) {
  if (!tmdbConfigured()) return movies;
  return inChunks(movies || [], 8, async (movie) => {
    if (!movie.tmdbId || movie.providers?.IN) return movie;
    try {
      const providers = await fetchIndiaProviders(movie.tmdbId);
      return providers ? { ...movie, providers } : movie;
    } catch {
      return movie; // unknown stays unknown — never invent availability
    }
  });
}

/** Enrich with runtimes where missing (tonight picker). Failure-tolerant. */
export async function enrichRuntimes(movies) {
  if (!tmdbConfigured()) return movies;
  return inChunks(movies || [], 8, async (movie) => {
    if (!movie.tmdbId || movie.runtime != null) return movie;
    try {
      const runtime = await fetchRuntime(movie.tmdbId);
      return runtime != null ? { ...movie, runtime } : movie;
    } catch {
      return movie;
    }
  });
}

/**
 * Browse-by-era data: most-voted films per decade from TMDB discover,
 * early cinema (1910s) to the 2020s. Each decade is failure-tolerant.
 */
export async function fetchErasFromTmdb() {
  const decades = [];
  for (let start = 1910; start <= 2020; start += 10) decades.push(start);
  const groups = await Promise.all(decades.map(async (start) => {
    try {
      const data = await tmdb('/discover/movie', {
        'primary_release_date.gte': `${start}-01-01`,
        'primary_release_date.lte': `${start + 9}-12-31`,
        sort_by: 'vote_count.desc',
        'vote_count.gte': start < 1950 ? 50 : 200,
        include_adult: 'false',
      });
      const movies = (data.results || []).slice(0, 12)
        .map((m) => normalizeListItem(m, 'released'));
      return { decade: start, label: `${start}s`, movies };
    } catch {
      return { decade: start, label: `${start}s`, movies: [] };
    }
  }));
  return groups.filter((g) => g.movies.length > 0);
}

export async function searchTmdb(query) {
  const data = await tmdb('/search/movie', { query });
  return (data.results || []).map((m) => normalizeListItem(m, 'released'));
}

// Actor-name search. TMDB list endpoints return no cast, so catalogue items
// have cast: [] and title search (/search/movie) can never answer "Vijay" or
// "Rajinikanth". Instead: /search/person to resolve the name, then
// /person/{id}/movie_credits for their films, normalized like any other
// catalogue item (poster/year/rating/votes/language) and
// tagged with the actor. Results are cached in-memory briefly; failures
// throw so callers can fall back to title results only.
const actorCache = new Map();
const ACTOR_CACHE_TTL = 30 * 60 * 1000;

export async function searchActorMovies(query) {
  const key = normalizeName(query);
  if (key.length < 2) return { actor: null, movies: [] };
  const cached = actorCache.get(key);
  if (cached && Date.now() - cached.at < ACTOR_CACHE_TTL) return cached.value;

  const data = await tmdb('/search/person', { query, include_adult: 'false' });
  const people = pickPersonMatches(data.results || [], query);
  if (!people.length) {
    const value = { actor: null, movies: [] };
    actorCache.set(key, { at: Date.now(), value });
    return value;
  }
  const today = new Date().toISOString().slice(0, 10);
  const perPerson = await Promise.all(people.map(async (person) => {
    const credits = await tmdb(`/person/${person.id}/movie_credits`);
    return personCreditMovies(person, credits.cast, (credit) =>
      normalizeListItem(
        credit,
        credit.release_date && credit.release_date <= today ? 'released' : 'upcoming'
      ));
  }));
  const top = people[0];
  const value = {
    actor: {
      id: top.id,
      name: top.name,
      profileUrl: top.profile_path ? `${IMG}/w185${top.profile_path}` : null,
    },
    movies: mergeMoviesById(...perPerson),
  };
  actorCache.set(key, { at: Date.now(), value });
  return value;
}

/** Actor names for search autocomplete (top TMDB person matches). */
export async function suggestTmdbPeople(query) {
  const data = await tmdb('/search/person', { query, include_adult: 'false' });
  return (data.results || [])
    .filter((p) => p.known_for_department === 'Acting')
    .slice(0, 5)
    .map((p) => p.name);
}

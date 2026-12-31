import { SAMPLE_MOVIES, SAMPLE_NEWS } from './sample-data';
import { tmdbConfigured, fetchCatalogFromTmdb, fetchMovieFromTmdb, searchTmdb, searchActorMovies, suggestTmdbPeople, fetchErasFromTmdb, enrichProviders, enrichRuntimes } from './tmdb';
import { loadState, store } from './store';
import { chennaiTheatresFor } from './chennai-theatres';
import { withTrailer, isSlate2027 } from './trailers';
import { searchMovies, mergeMoviesById, tagActorMatches } from './search';
import { libraryPool } from './languages';

// Single entry point for catalogue data. Real TMDB data when a key is
// configured server-side; otherwise the clearly labelled sample catalogue.
// Admin corrections / trivia overrides / news verification are applied here
// so edits reflect on movie pages immediately.

export const dataMode = () => (tmdbConfigured() ? 'tmdb' : 'sample');

function applyOverrides(movie) {
  const correction = store.corrections[movie.id];
  const out = { ...movie, ...(correction || {}) };
  if (store.triviaOverrides[movie.id]) out.trivia = store.triviaOverrides[movie.id];
  out.news = (movie.news || []).map((n) => ({
    ...n,
    verified: store.newsVerified[n.id] ?? n.verified,
  }));
  // Every movie gets the Chennai theatre list, regardless of status or
  // data mode. Live showtimes are linked out to BookMyShow / District
  // (see lib/chennai-theatres.js) — no placeholder times are published.
  out.cinemas = chennaiTheatresFor();
  out.pinned = Boolean(out.pinned);
  if (out.voteCount === undefined) out.voteCount = null;
  // Trailer fields carry only a real TMDB video (detail lookup); cards
  // resolve theirs lazily and hide the button when TMDB lists none.
  // 2027 films are flagged for the slate.
  out.slate2027 = isSlate2027(out);
  return withTrailer(out);
}

let cache = { at: 0, movies: null };
let catalogBuiltAt = null;

/** When the catalogue was last built/fetched — a real timestamp, never a dash. */
export function catalogUpdatedAt() {
  return catalogBuiltAt || (cache.at ? new Date(cache.at).toISOString() : null);
}
export async function getCatalog({ force = false } = {}) {
  await loadState();
  if (dataMode() === 'sample') { catalogBuiltAt = catalogBuiltAt || new Date().toISOString(); return SAMPLE_MOVIES.map(applyOverrides); }
  if (!force && cache.movies && Date.now() - cache.at < 10 * 60 * 1000) {
    return cache.movies.map(applyOverrides);
  }
  try {
    const movies = await fetchCatalogFromTmdb();
    cache = { at: Date.now(), movies };
    catalogBuiltAt = new Date(cache.at).toISOString();
    return movies.map(applyOverrides);
  } catch {
    // TMDB unreachable: fall back to labelled sample data rather than break.
    catalogBuiltAt = catalogBuiltAt || new Date().toISOString();
    return SAMPLE_MOVIES.map(applyOverrides);
  }
}

export async function getMovie(id) {
  await loadState();
  if (dataMode() === 'tmdb' && id.startsWith('tmdb-')) {
    try {
      const movie = await fetchMovieFromTmdb(id.replace('tmdb-', ''));
      return applyOverrides(movie);
    } catch {
      return null;
    }
  }
  const movie = SAMPLE_MOVIES.find((m) => m.id === id);
  return movie ? applyOverrides(movie) : null;
}

export async function getRelated(movie, limit = 6) {
  if (movie.related?.length) return movie.related.slice(0, limit).map((m) => withTrailer({ ...m, slate2027: isSlate2027(m) }));
  const catalog = await getCatalog();
  return catalog
    .filter((m) => m.id !== movie.id && m.genres.some((g) => movie.genres.includes(g)))
    .sort((a, b) => (b.trendingScore || 0) - (a.trendingScore || 0))
    .slice(0, limit);
}

export async function getNewsFeed() {
  await loadState();
  // Live mode: news comes only from official/verified sources integrated via
  // the refresh job; until a news source is connected the feed stays empty
  // rather than inventing items. Sample mode shows labelled placeholders.
  if (dataMode() === 'tmdb') return [];
  return SAMPLE_NEWS.map((n) => ({ ...n, verified: store.newsVerified[n.id] ?? n.verified }));
}

export { searchTmdb };

/**
 * Search a pool of films by title AND actor name, with filters applied to
 * both. Live mode merges TMDB title search with the matched actor's movie
 * credits (catalogue items carry no cast, so actor search needs the person
 * lookup — see lib/tmdb.js); sample mode tags cast matches locally. Either
 * lookup failing still returns the other results.
 *
 * Returns { results, actor, actorMovies, otherMovies, pool } where
 * actorMovies are the matched actor's films (most popular first) for the
 * "Movies with <actor>" grouping, otherMovies the remaining matches, and
 * pool the merged catalogue (for filter options). With libraryOnly, merged
 * live results are held to the Library pool rules (released + 2027 slate).
 */
export async function searchCatalog(pool, params = {}, { libraryOnly = false } = {}) {
  const q = String(params.q || '').trim();
  if (!q) {
    const results = searchMovies(pool, params);
    return { results, actor: null, actorMovies: [], otherMovies: results, pool };
  }

  let actor = null;
  let merged = pool;
  if (dataMode() === 'tmdb') {
    const [titleRes, actorRes] = await Promise.allSettled([searchTmdb(q), searchActorMovies(q)]);
    const titleMovies = titleRes.status === 'fulfilled' ? titleRes.value : [];
    const actorData = actorRes.status === 'fulfilled' ? actorRes.value : { actor: null, movies: [] };
    actor = actorData.actor;
    merged = mergeMoviesById(pool, titleMovies, actorData.movies);
    if (libraryOnly) merged = libraryPool(merged);
  } else {
    const tagged = tagActorMatches(pool, q);
    actor = tagged.actor;
    merged = tagged.movies;
  }

  const matched = searchMovies(merged, params);
  const actorMovies = matched
    .filter((m) => m.matchedActor)
    .sort((a, b) =>
      (b.trendingScore || 0) - (a.trendingScore || 0) ||
      String(b.releaseDate || '').localeCompare(String(a.releaseDate || '')));
  const otherMovies = matched.filter((m) => !m.matchedActor);
  // Only claim an actor match if some of their films survive the filters.
  if (!actorMovies.length) actor = null;
  return { results: [...actorMovies, ...otherMovies], actor, actorMovies, otherMovies, pool: merged };
}

/** Autocomplete suggestions: actor names first, then film titles. */
export async function searchSuggestions(query) {
  const q = String(query || '').trim();
  if (q.length < 2) return [];
  const catalog = await getCatalog();
  let actors = [];
  if (dataMode() === 'tmdb') {
    actors = await suggestTmdbPeople(q).catch(() => []);
  } else {
    const names = [...new Set(catalog.flatMap((m) => (m.cast || []).map((c) => c.name)))];
    actors = names.filter((n) => n.toLowerCase().includes(q.toLowerCase())).slice(0, 5);
  }
  const titles = searchMovies(catalog, { q }).slice(0, 5).map((m) => m.title);
  return [...new Set([...actors, ...titles])].slice(0, 8);
}


export { enrichProviders, enrichRuntimes };

/**
 * Browse-by-era groups. Live mode: TMDB discover per decade (cached by
 * Next fetch). Sample mode: the labelled sample catalogue grouped by
 * decade. Highlights are computed from the actual films shown.
 */
export async function getEras() {
  await loadState();
  let groups;
  if (dataMode() === 'tmdb') {
    try {
      groups = await fetchErasFromTmdb();
    } catch {
      groups = [];
    }
    if (!groups.length) groups = sampleEraGroups();
  } else {
    groups = sampleEraGroups();
  }
  return groups.map((g) => {
    const movies = g.movies.map(applyOverrides);
    const top = [...movies]
      .filter((m) => m.rating != null)
      .sort((a, b) => (b.voteCount || 0) - (a.voteCount || 0))[0] || movies[0];
    const genreCounts = {};
    movies.forEach((m) => (m.genres || []).forEach((genre) => {
      genreCounts[genre] = (genreCounts[genre] || 0) + 1;
    }));
    const topGenres = Object.entries(genreCounts)
      .sort((a, b) => b[1] - a[1]).slice(0, 3).map(([genre]) => genre);
    return { ...g, movies, highlight: top || null, topGenres };
  });
}

function sampleEraGroups() {
  const byDecade = new Map();
  for (const movie of SAMPLE_MOVIES) {
    if (movie.status === 'upcoming' || movie.decade == null) continue;
    if (!byDecade.has(movie.decade)) byDecade.set(movie.decade, []);
    byDecade.get(movie.decade).push(movie);
  }
  return [...byDecade.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([decade, movies]) => ({ decade, label: `${decade}s`, movies }));
}

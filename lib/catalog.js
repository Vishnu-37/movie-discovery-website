import { SAMPLE_MOVIES, SAMPLE_NEWS } from './sample-data';
import { tmdbConfigured, fetchCatalogFromTmdb, fetchMovieFromTmdb, searchTmdb } from './tmdb';
import { loadState, store } from './store';
import { chennaiTheatresFor } from './chennai-theatres';
import { withTrailer, isSlate2027 } from './trailers';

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
  // Every film gets a YouTube trailer link: the real TMDB video when the
  // detail lookup found one, otherwise an honestly labelled YouTube
  // search link (lib/trailers.js). 2027 films are flagged for the slate.
  out.slate2027 = isSlate2027(out);
  return withTrailer(out);
}

let cache = { at: 0, movies: null };
export async function getCatalog({ force = false } = {}) {
  await loadState();
  if (dataMode() === 'sample') return SAMPLE_MOVIES.map(applyOverrides);
  if (!force && cache.movies && Date.now() - cache.at < 10 * 60 * 1000) {
    return cache.movies.map(applyOverrides);
  }
  try {
    const movies = await fetchCatalogFromTmdb();
    cache = { at: Date.now(), movies };
    return movies.map(applyOverrides);
  } catch {
    // TMDB unreachable: fall back to labelled sample data rather than break.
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

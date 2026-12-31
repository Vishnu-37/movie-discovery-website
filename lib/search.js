import { isUnreleased } from './movie-display.js';

// Local search index: inverted token index with weighted scoring over
// title, cast, crew, genres, language and country. Swap for Meilisearch /
// Typesense / PostgreSQL full-text search at scale (see README).

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

export function buildIndex(movies) {
  const index = new Map();
  const add = (token, id, weight) => {
    if (!index.has(token)) index.set(token, new Map());
    const m = index.get(token);
    m.set(id, Math.max(m.get(id) || 0, weight));
  };
  for (const movie of movies) {
    tokenize(movie.title).forEach((t) => add(t, movie.id, 10));
    (movie.cast || []).forEach((c) => tokenize(c.name).forEach((t) => add(t, movie.id, 6)));
    (movie.crew || []).forEach((c) => tokenize(c.name).forEach((t) => add(t, movie.id, 4)));
    (movie.genres || []).forEach((genre) => tokenize(genre).forEach((t) => add(t, movie.id, 5)));
    tokenize(movie.language).forEach((t) => add(t, movie.id, 3));
    tokenize(movie.country).forEach((t) => add(t, movie.id, 3));
    add(String(movie.year), movie.id, 4);
  }
  return index;
}

export function searchMovies(movies, { q = '', decade, year, genre, language, country, minRating, status } = {}) {
  let pool = movies.filter((m) => {
    if (status && m.status !== status) return false;
    if (decade && m.decade !== Number(decade)) return false;
    if (year && m.year !== Number(year)) return false;
    if (genre && !m.genres.includes(genre)) return false;
    if (language && m.language !== language) return false;
    if (country && m.country !== country) return false;
    if (minRating && (isUnreleased(m) || m.rating == null || m.rating < Number(minRating))) return false;
    return true;
  });

  const query = String(q).trim().toLowerCase();
  if (!query) {
    return pool.sort((a, b) => (b.trendingScore || 0) - (a.trendingScore || 0));
  }
  const index = buildIndex(pool);
  const scores = new Map();
  for (const token of tokenize(query)) {
    for (const [indexed, hits] of index) {
      const factor = indexed === token ? 1 : indexed.startsWith(token) ? 0.6 : 0;
      if (!factor) continue;
      for (const [id, weight] of hits) scores.set(id, (scores.get(id) || 0) + weight * factor);
    }
  }
  // Substring title boost for multi-word queries.
  for (const m of pool) {
    if (m.title.toLowerCase().includes(query)) scores.set(m.id, (scores.get(m.id) || 0) + 15);
  }
  return pool
    .filter((m) => scores.has(m.id))
    .sort((a, b) => scores.get(b.id) - scores.get(a.id));
}

export function filterOptions(movies) {
  const uniq = (arr) => [...new Set(arr)].sort();
  return {
    decades: uniq(movies.map((m) => m.decade)).sort((a, b) => a - b),
    years: uniq(movies.map((m) => m.year)).sort((a, b) => b - a),
    genres: uniq(movies.flatMap((m) => m.genres)),
    languages: uniq(movies.map((m) => m.language)),
    countries: uniq(movies.map((m) => m.country)),
  };
}

// --- Actor-name search -----------------------------------------------------
// TMDB list endpoints return no cast, so catalogue items have cast: [] and
// a purely local index can never match an actor's name in live mode. These
// pure helpers support the fix: match the query to a person (TMDB
// /search/person, or sample catalogue cast), pull that person's movie
// credits, tag each film with the matched actor (so the local index and
// filters apply), and merge/dedupe with title results. Kept dependency-free
// so smoke tests can exercise them with fixtures, no live key needed.

export function normalizeName(text) {
  return tokenize(text).join(' ');
}

/** How well a person's name matches the query. 0 = not a match. */
export function nameMatchScore(personName, query) {
  const name = normalizeName(personName);
  const q = normalizeName(query);
  if (!name || q.length < 2) return 0;
  if (name === q) return 100;
  if (name.startsWith(`${q} `)) return 90;
  const nameTokens = name.split(' ');
  const queryTokens = q.split(' ');
  if (queryTokens.every((t) => nameTokens.includes(t))) return 85;
  if (queryTokens.every((t) => nameTokens.some((n) => n.startsWith(t)))) return 75;
  return 0;
}

/**
 * Pick the person(s) a query most likely means. Exact/close name matches
 * first, actors (known_for_department "Acting") boosted, popularity as
 * tiebreak. Only the top match is returned, plus any exact-name duplicates
 * (same name, different TMDB person records) up to `limit` — so searching
 * "Vijay" returns Vijay's films, not a merge of every Vijay.
 */
export function pickPersonMatches(people, query, limit = 2) {
  const scored = (people || [])
    .map((person) => ({ person, score: nameMatchScore(person?.name, query) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) =>
      (b.score + (b.person.known_for_department === 'Acting' ? 3 : 0)) -
        (a.score + (a.person.known_for_department === 'Acting' ? 3 : 0)) ||
      (b.person.popularity || 0) - (a.person.popularity || 0));
  if (!scored.length) return [];
  const top = scored[0];
  const picked = [top.person];
  for (const { person, score } of scored.slice(1)) {
    if (picked.length >= limit) break;
    if (score === 100 && normalizeName(person.name) === normalizeName(top.person.name)) {
      picked.push(person);
    }
  }
  return picked;
}

/**
 * Turn a person's TMDB movie_credits cast list into site movie objects via
 * `mapCredit(credit, person)`. Adult entries and untitled credits are
 * dropped, duplicates removed, most popular first (release date tiebreak),
 * capped at `limit`. Each film is tagged with cast + matchedActor so local
 * search/filters and the "Movies with <actor>" grouping work.
 */
export function personCreditMovies(person, castCredits, mapCredit, limit = 40) {
  const byId = new Map();
  for (const credit of castCredits || []) {
    if (!credit || credit.adult || !credit.title || credit.id == null) continue;
    const prev = byId.get(credit.id);
    if (!prev || (credit.popularity || 0) > (prev.popularity || 0)) byId.set(credit.id, credit);
  }
  return [...byId.values()]
    .sort((a, b) =>
      (b.popularity || 0) - (a.popularity || 0) ||
      (b.vote_count || 0) - (a.vote_count || 0) ||
      String(b.release_date || '').localeCompare(String(a.release_date || '')))
    .slice(0, limit)
    .map((credit) => {
      const movie = mapCredit(credit, person);
      movie.cast = [{ name: person.name, character: credit.character || '' }];
      movie.matchedActor = { id: person.id ?? null, name: person.name, character: credit.character || '' };
      return movie;
    });
}

/**
 * Merge movie lists by id, first occurrence wins — except actor tagging:
 * if a later copy carries matchedActor/cast and the kept copy has no cast
 * (typical for TMDB catalogue items), the kept copy is enriched with it.
 */
export function mergeMoviesById(...lists) {
  const byId = new Map();
  for (const list of lists) {
    for (const movie of list || []) {
      if (!movie?.id) continue;
      const existing = byId.get(movie.id);
      if (!existing) {
        byId.set(movie.id, movie);
      } else if (movie.matchedActor && !(existing.cast || []).length) {
        byId.set(movie.id, { ...existing, cast: movie.cast, matchedActor: movie.matchedActor });
      } else if (movie.matchedActor && !existing.matchedActor) {
        byId.set(movie.id, { ...existing, matchedActor: movie.matchedActor });
      }
    }
  }
  return [...byId.values()];
}

/**
 * Sample mode: catalogue films already carry cast. If the query matches a
 * cast member's name, return that actor plus the pool with their films
 * tagged (cloned, originals untouched) for grouping/badging.
 */
export function tagActorMatches(movies, query) {
  const names = [...new Set((movies || []).flatMap((m) => (m.cast || []).map((c) => c.name)))];
  const [actor] = pickPersonMatches(names.map((name) => ({ name })), query, 1);
  if (!actor) return { actor: null, movies };
  const tagged = movies.map((movie) => {
    const credit = (movie.cast || []).find((c) => c.name === actor.name);
    return credit
      ? { ...movie, matchedActor: { id: null, name: actor.name, character: credit.character || '' } }
      : movie;
  });
  return { actor: { id: null, name: actor.name }, movies: tagged };
}

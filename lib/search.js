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
    if (minRating && (m.rating == null || m.rating < Number(minRating))) return false;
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

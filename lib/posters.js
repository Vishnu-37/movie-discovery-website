// Official poster/backdrop artwork helpers (pure, unit-testable).
// Data comes from TMDB's /movie/{id}/images endpoint, fetched server-side
// in lib/tmdb.js. Nothing here invents artwork: entries without a TMDB
// file_path are dropped, and an empty list stays empty (the gallery
// section is then hidden on the movie page).

const IMG = 'https://image.tmdb.org/t/p';

// Languages our India-focused audience is most likely to want first.
// Textless artwork (iso_639_1: null) ranks with English: it is usually
// the clean key art released by the film's team.
export const POSTER_LANGUAGE_PRIORITY = ['en', 'ta', 'te', 'hi', 'ml', 'kn'];

export const POSTER_LANGUAGE_LABELS = {
  en: 'English', ta: 'Tamil', te: 'Telugu', hi: 'Hindi', ml: 'Malayalam',
  kn: 'Kannada', bn: 'Bengali', mr: 'Marathi', pa: 'Punjabi',
  ja: 'Japanese', fr: 'French', it: 'Italian', ko: 'Korean', es: 'Spanish',
  de: 'German', zh: 'Chinese', ru: 'Russian', ar: 'Arabic',
};

export function posterLanguageLabel(code) {
  if (!code) return 'Textless';
  return POSTER_LANGUAGE_LABELS[code] || code.toUpperCase();
}

function languageRank(code) {
  if (!code) return 0; // textless key art first, alongside English
  const index = POSTER_LANGUAGE_PRIORITY.indexOf(code);
  return index === -1 ? POSTER_LANGUAGE_PRIORITY.length + 1 : index;
}

/**
 * Sort TMDB image entries best-first: preferred languages first, then
 * community vote average, then vote count, then resolution. Duplicate
 * file paths are removed. Returns a new array; input is untouched.
 */
export function sortPosterImages(images) {
  const seen = new Set();
  return (images || [])
    .filter((img) => img && typeof img.file_path === 'string' && img.file_path.startsWith('/'))
    .filter((img) => {
      if (seen.has(img.file_path)) return false;
      seen.add(img.file_path);
      return true;
    })
    .slice()
    .sort((a, b) =>
      languageRank(a.iso_639_1) - languageRank(b.iso_639_1) ||
      (b.vote_average || 0) - (a.vote_average || 0) ||
      (b.vote_count || 0) - (a.vote_count || 0) ||
      (b.width || 0) * (b.height || 0) - (a.width || 0) * (a.height || 0));
}

/** Normalize one TMDB image entry into the shape the gallery renders. */
export function normalizePosterImage(img, kind = 'poster') {
  if (!img?.file_path) return null;
  const language = img.iso_639_1 || null;
  return {
    kind,
    filePath: img.file_path,
    // Thumbnails via next/image (w342 posters / w780 backdrops); the
    // lightbox and download link use TMDB's original-size file.
    thumbUrl: `${IMG}/${kind === 'backdrop' ? 'w780' : 'w342'}${img.file_path}`,
    fullUrl: `${IMG}/original${img.file_path}`,
    language,
    languageLabel: posterLanguageLabel(language),
    width: img.width || null,
    height: img.height || null,
    aspectRatio: img.aspect_ratio || (img.width && img.height ? img.width / img.height : null),
    voteAverage: img.vote_average ?? null,
    voteCount: img.vote_count ?? null,
  };
}

/**
 * Turn a TMDB /images payload into { posters, backdrops }, best-first
 * and capped so the movie page stays light. Handles null/empty payloads.
 */
export function normalizeMovieImages(payload, { maxPosters = 18, maxBackdrops = 8 } = {}) {
  if (!payload || typeof payload !== 'object') return { posters: [], backdrops: [] };
  const posters = sortPosterImages(payload.posters)
    .slice(0, maxPosters)
    .map((img) => normalizePosterImage(img, 'poster'))
    .filter(Boolean);
  const backdrops = sortPosterImages(payload.backdrops)
    .slice(0, maxBackdrops)
    .map((img) => normalizePosterImage(img, 'backdrop'))
    .filter(Boolean);
  return { posters, backdrops };
}

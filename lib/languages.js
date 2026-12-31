// Separate film lists by language (/languages). Section order puts the
// Indian-language lists first, then English, then anything else present
// in the catalogue. Counts/sections derive from the same pool the
// Library filters (released + now-playing + 2027 slate), so each
// "View all" link to /library?language=<Language> matches its count.

export const LANGUAGE_SECTIONS = [
  { language: 'Tamil', native: 'தமிழ்', code: 'ta' },
  { language: 'Telugu', native: 'తెలుగు', code: 'te' },
  { language: 'Hindi', native: 'हिन्दी', code: 'hi' },
  { language: 'Malayalam', native: 'മലയാളം', code: 'ml' },
  { language: 'Kannada', native: 'ಕನ್ನಡ', code: 'kn' },
  { language: 'English', native: 'English', code: 'en' },
  { language: 'Bengali', native: 'বাংলা', code: 'bn' },
  { language: 'Marathi', native: 'मराठी', code: 'mr' },
  { language: 'Punjabi', native: 'ਪੰਜਾਬੀ', code: 'pa' },
];

/** Films the Library (and therefore language lists) covers. */
export const libraryPool = (movies) =>
  movies.filter((m) => m.status !== 'upcoming' || m.slate2027);

/**
 * Group catalogue films into ordered language sections. Known languages
 * first (in LANGUAGE_SECTIONS order), then any other language present,
 * alphabetically. Empty sections are omitted.
 */
export function groupMoviesByLanguage(movies) {
  const pool = libraryPool(movies);
  const byLanguage = new Map();
  for (const movie of pool) {
    const language = movie.language || 'Unknown';
    if (!byLanguage.has(language)) byLanguage.set(language, []);
    byLanguage.get(language).push(movie);
  }
  for (const list of byLanguage.values()) {
    list.sort((a, b) =>
      Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
      (b.trendingScore || 0) - (a.trendingScore || 0));
  }
  const sections = [];
  for (const meta of LANGUAGE_SECTIONS) {
    const films = byLanguage.get(meta.language);
    if (films?.length) {
      sections.push({ ...meta, films, count: films.length });
      byLanguage.delete(meta.language);
    }
  }
  for (const language of [...byLanguage.keys()].sort()) {
    const films = byLanguage.get(language);
    sections.push({ language, native: language, code: null, films, count: films.length });
  }
  return sections;
}

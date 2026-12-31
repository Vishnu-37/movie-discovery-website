// Visitor preferences: chosen languages + OTT services, saved once in the
// browser (localStorage) and used to filter the homepage and to default
// the "What should I watch tonight?" picker. Pure helpers here so the
// smoke test can exercise the filtering without a browser.

export const PREFS_KEY = 'mdw-prefs';
export const PREFS_EVENT = 'mdw:prefs-changed';

export const PREF_LANGUAGES = [
  'Tamil', 'Telugu', 'Hindi', 'Malayalam', 'Kannada', 'English',
  'Bengali', 'Marathi', 'Punjabi',
];

// OTT services offered in the picker (India focus). `aliases` are the
// provider names TMDB/JustWatch use for the same service, so matching
// works against real provider data without inventing availability.
export const OTT_SERVICES = [
  { name: 'Netflix', aliases: ['Netflix', 'Netflix basic with Ads'] },
  { name: 'Prime Video', aliases: ['Amazon Prime Video', 'Prime Video', 'Amazon Video'] },
  { name: 'JioHotstar', aliases: ['JioHotstar', 'Disney Plus Hotstar', 'Hotstar'] },
  { name: 'ZEE5', aliases: ['Zee5', 'ZEE5'] },
  { name: 'SonyLIV', aliases: ['Sony Liv', 'SonyLIV'] },
  { name: 'Apple TV+', aliases: ['Apple TV Plus', 'Apple TV+', 'Apple TV'] },
  { name: 'YouTube', aliases: ['YouTube', 'YouTube Premium'] },
  { name: 'JioCinema', aliases: ['JioCinema'] },
  { name: 'aha', aliases: ['Aha', 'aha'] },
  { name: 'Sun NXT', aliases: ['Sun Nxt', 'Sun NXT'] },
];

const norm = (s) => String(s || '').trim().toLowerCase();

/** Map a TMDB/JustWatch provider name to a picker service name, or null. */
export function ottServiceForProvider(providerName) {
  const p = norm(providerName);
  if (!p) return null;
  const hit = OTT_SERVICES.find((s) => s.aliases.some((a) => norm(a) === p));
  return hit ? hit.name : null;
}

/** Streaming provider names for a film in India (empty when unknown). */
export function streamProviderNames(movie) {
  const india = movie?.providers?.IN;
  if (!india) return [];
  const detailed = (india.streamProviders || []).map((p) => p.name).filter(Boolean);
  return detailed.length ? detailed : (india.stream || []);
}

/** True when provider data exists for this film (known, even if empty). */
export function hasProviderData(movie) {
  return Boolean(movie?.providers && 'IN' in movie.providers);
}

/**
 * Does a film match the visitor's preferences?
 * - Languages: when chosen, the film's language must be one of them.
 * - OTT: when chosen, the film must stream on a chosen service.
 *   Films whose provider data is simply unknown (not fetched yet) are
 *   NOT excluded by the OTT filter — we never claim a film is unavailable
 *   just because we haven't checked; known-empty availability (checked,
 *   streams nowhere in India) does not match a chosen service.
 */
export function matchesPreferences(movie, prefs) {
  const languages = prefs?.languages || [];
  const ott = prefs?.ott || [];
  if (languages.length && !languages.includes(movie.language)) return false;
  if (ott.length && hasProviderData(movie)) {
    const services = streamProviderNames(movie)
      .map(ottServiceForProvider)
      .filter(Boolean);
    if (!services.some((s) => ott.includes(s))) return false;
  }
  return true;
}

export function filterByPreferences(movies, prefs) {
  if (!prefs?.languages?.length && !prefs?.ott?.length) return movies;
  return (movies || []).filter((m) => matchesPreferences(m, prefs));
}

export const emptyPrefs = () => ({ languages: [], ott: [] });

export function sanitizePrefs(raw) {
  const languages = (raw?.languages || []).filter((l) => PREF_LANGUAGES.includes(l));
  const ott = (raw?.ott || []).filter((o) => OTT_SERVICES.some((s) => s.name === o));
  return { languages, ott };
}

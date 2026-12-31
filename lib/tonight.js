// "What should I watch tonight?" — pure scoring helpers over real
// catalogue data. Reasons are built only from actual film fields
// (genres, rating/votes, language, runtime, platform); nothing invented.

import { MIN_VOTES } from './config.js';
import { isUnreleased } from './movie-display.js';
import { ottServiceForProvider, streamProviderNames, hasProviderData } from './preferences.js';

export const MOODS = [
  { id: 'feel-good', label: '😊 Feel-good', genres: ['Comedy', 'Romance', 'Family', 'Animation'] },
  { id: 'thriller', label: '😱 Thriller / suspense', genres: ['Thriller', 'Mystery', 'Crime', 'Horror'] },
  { id: 'emotional', label: '🥹 Emotional', genres: ['Drama', 'Romance'] },
  { id: 'comedy', label: '😂 Comedy', genres: ['Comedy'] },
  { id: 'action', label: '💥 Action-packed', genres: ['Action', 'Adventure', 'War'] },
  { id: 'family', label: '👨‍👩‍👧 Family night', genres: ['Family', 'Animation', 'Comedy', 'Adventure'] },
  { id: 'mind-bending', label: '🌀 Mind-bending', genres: ['Sci-Fi', 'Mystery', 'Thriller'] },
];

export const RUNTIMES = [
  { id: 'short', label: 'Short (under 100 min)', test: (min) => min != null && min < 100 },
  { id: 'standard', label: 'Standard (100–150 min)', test: (min) => min != null && min >= 100 && min <= 150 },
  { id: 'long', label: 'Long epic (over 150 min)', test: (min) => min != null && min > 150 },
  { id: 'any', label: 'Any length', test: () => true },
];

export function moodById(id) {
  return MOODS.find((m) => m.id === id) || null;
}

export function runtimeById(id) {
  return RUNTIMES.find((r) => r.id === id) || RUNTIMES[RUNTIMES.length - 1];
}

/**
 * Score + explain one film for tonight's choices. Returns null when the
 * film is a hard mismatch (unreleased, wrong language, known to stream
 * only elsewhere, runtime known and outside the chosen band).
 * Unknown runtime/platform never hard-excludes — it just scores lower
 * and the reason says so honestly.
 */
export function scoreForTonight(movie, { mood, language, runtime, platform } = {}) {
  if (!movie || isUnreleased(movie)) return null;
  if (language && movie.language !== language) return null;

  const reasons = [];
  let score = 0;

  const moodDef = moodById(mood);
  if (moodDef) {
    const hits = (movie.genres || []).filter((g) => moodDef.genres.includes(g));
    if (!hits.length) return null;
    score += hits.length * 30;
    reasons.push(`${hits.join(' + ')} for a ${moodDef.label.replace(/^\S+\s/, '').toLowerCase()} mood`);
  }

  if (language) {
    score += 15;
    reasons.push(`${language} film`);
  }

  const runtimeDef = runtimeById(runtime);
  if (runtime && runtime !== 'any') {
    if (movie.runtime != null) {
      if (!runtimeDef.test(movie.runtime)) return null;
      score += 15;
      reasons.push(`${movie.runtime} min — fits your time`);
    } else {
      reasons.push('Runtime not listed on TMDB');
    }
  } else if (movie.runtime != null) {
    reasons.push(`${movie.runtime} min`);
  }

  if (platform) {
    const services = streamProviderNames(movie).map(ottServiceForProvider).filter(Boolean);
    if (services.includes(platform)) {
      score += 25;
      reasons.push(`Streaming on ${platform} in India`);
    } else if (hasProviderData(movie)) {
      return null; // checked: not on the chosen platform
    } else {
      reasons.push(`Check ${platform} availability on the film page`);
    }
  }

  const votes = Number(movie.voteCount);
  if (movie.rating != null && Number.isFinite(votes) && votes >= MIN_VOTES) {
    score += movie.rating * 4 + Math.min(10, Math.log10(votes));
    reasons.push(`★ ${Number(movie.rating).toFixed(1)} from ${votes.toLocaleString('en-IN')} TMDB votes`);
  } else if (movie.rating != null) {
    score += 4;
    reasons.push('Newer / fewer TMDB ratings so far');
  }

  score += Math.min(15, (movie.trendingScore || 0) / 10);
  return { movie, score, reasons };
}

/** Deterministic shuffle from a seed so "show 3 more" pages through picks. */
export function seededShuffle(items, seed = 0) {
  const out = [...items];
  let s = (Number(seed) || 0) * 2654435761 % 4294967296;
  const rand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Pick 3 suggestions: score everything, keep the strongest pool, then
 * rotate by seed so reshuffling shows different strong picks first.
 */
export function suggestTonight(movies, choices = {}, seed = 0, count = 3) {
  const scored = (movies || [])
    .map((m) => scoreForTonight(m, choices))
    .filter(Boolean)
    .sort((a, b) => b.score - a.score);
  if (!scored.length) return { picks: [], total: 0 };
  const pool = scored.slice(0, Math.max(count * 4, 12));
  const rotated = seed > 0
    ? [...seededShuffle(pool.slice(count), seed), ...pool.slice(0, count)]
    : pool;
  // Prefer genre variety within the 3 when possible.
  const picks = [];
  const usedGenres = new Set();
  for (const item of rotated) {
    if (picks.length >= count) break;
    const lead = item.movie.genres?.[0];
    if (picks.length < count - 1 && lead && usedGenres.has(lead) && rotated.length > count) continue;
    picks.push(item);
    if (lead) usedGenres.add(lead);
  }
  for (const item of rotated) {
    if (picks.length >= count) break;
    if (!picks.includes(item)) picks.push(item);
  }
  return { picks, total: scored.length };
}

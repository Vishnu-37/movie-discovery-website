// Pure display helpers for ratings and release dates, shared by server
// and client components and exercised directly by the smoke test.
// Honesty rules: never show a rating for an unreleased film, never show
// a score below MIN_VOTES, never invent a release date.

import { MIN_VOTES } from './config.js';

const EXACT_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** True only for a real calendar date in YYYY-MM-DD form. */
export function hasExactReleaseDate(movie) {
  const d = movie?.releaseDate;
  if (!d || !EXACT_DATE.test(d)) return false;
  const parsed = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === d;
}

/** Whole days from today (local) until the exact release date, or null. */
export function daysUntilRelease(movie, now = new Date()) {
  if (!hasExactReleaseDate(movie)) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const [y, m, d] = movie.releaseDate.split('-').map(Number);
  const release = new Date(y, m - 1, d);
  return Math.round((release - today) / 86400000);
}

/**
 * A film is unreleased when its exact release date is in the future, or
 * it is flagged upcoming / on the 2027 slate without an exact date.
 */
export function isUnreleased(movie, now = new Date()) {
  const days = daysUntilRelease(movie, now);
  if (days != null) return days > 0;
  return movie?.status === 'upcoming' || Boolean(movie?.slate2027);
}

/** "1.2k" / "345" / "2.3L" style compact vote counts (Indian-friendly). */
export function formatVoteCount(count) {
  const n = Number(count);
  if (!Number.isFinite(n) || n < 0) return null;
  if (n < 1000) return String(Math.round(n));
  if (n < 100000) {
    const v = n / 1000;
    return `${v >= 100 ? Math.round(v) : v.toFixed(1).replace(/\.0$/, '')}k`;
  }
  if (n < 10000000) {
    const v = n / 100000;
    return `${v >= 100 ? Math.round(v) : v.toFixed(1).replace(/\.0$/, '')}L`;
  }
  const v = n / 10000000;
  return `${v.toFixed(1).replace(/\.0$/, '')}Cr`;
}

/**
 * Rating label for a film:
 * - unreleased            -> null (show the release label instead)
 * - rating missing or
 *   voteCount < MIN_VOTES -> "Not enough ratings"
 * - otherwise             -> "★ 7.8 (1.2k votes)"
 */
export function ratingLabel(movie, now = new Date()) {
  if (!movie || isUnreleased(movie, now)) return null;
  const votes = Number(movie.voteCount);
  if (movie.rating == null || !Number.isFinite(votes) || votes < MIN_VOTES) {
    return 'Not enough ratings';
  }
  return `★ ${Number(movie.rating).toFixed(1)} (${formatVoteCount(votes)} votes)`;
}

export function formatReleaseDate(iso) {
  if (!iso || !EXACT_DATE.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}

/**
 * Release label for unreleased films:
 * - exact future date -> "Releases 12 Jan 2027 · in 12 days"
 *   ("Releases tomorrow" / "Releases today" at the boundary)
 * - no exact date     -> "Date to be announced"
 * Returns null for released films.
 */
export function releaseLabel(movie, now = new Date()) {
  if (!isUnreleased(movie, now)) return null;
  if (!hasExactReleaseDate(movie)) return 'Date to be announced';
  const days = daysUntilRelease(movie, now);
  const date = formatReleaseDate(movie.releaseDate);
  if (days <= 0) return `Releases today · ${date}`;
  if (days === 1) return `Releases tomorrow · ${date}`;
  return `Releases ${date} · in ${days} days`;
}

/** "31 Dec 2026, 8:05 pm IST" — always a real timestamp, Asia/Kolkata. */
export function formatLastUpdated(iso) {
  const date = iso ? new Date(iso) : new Date();
  const valid = !Number.isNaN(date.getTime()) ? date : new Date();
  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric', month: 'short', year: 'numeric',
    hour: 'numeric', minute: '2-digit', hour12: true,
  }).format(valid);
  return `${parts} IST`;
}

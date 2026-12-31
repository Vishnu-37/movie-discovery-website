// iCalendar (.ics) generation for release reminders. Pure + dependency
// free so the smoke test can validate the output. Only exact release
// dates produce an event — a TBA date returns null, never an invented day.

import { hasExactReleaseDate } from './movie-display.js';

const escapeText = (s) => String(s || '')
  .replace(/\\/g, '\\\\')
  .replace(/;/g, '\\;')
  .replace(/,/g, '\\,')
  .replace(/\r?\n/g, '\\n');

const fold = (line) => {
  // RFC 5545: fold long lines at 75 octets (approximated by chars here,
  // safe for the ASCII-heavy lines we emit; continuations start with a space).
  if (line.length <= 75) return line;
  const chunks = [line.slice(0, 75)];
  let rest = line.slice(75);
  while (rest.length > 74) {
    chunks.push(` ${rest.slice(0, 74)}`);
    rest = rest.slice(74);
  }
  if (rest) chunks.push(` ${rest}`);
  return chunks.join('\r\n');
};

const compact = (isoDate) => isoDate.replace(/-/g, '');

function nextDay(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + 1));
  return date.toISOString().slice(0, 10);
}

/**
 * Build an all-day release-day calendar event for a film, or null when
 * the film has no exact release date.
 */
export function buildReleaseIcs(movie, siteUrl = '') {
  if (!movie || !hasExactReleaseDate(movie)) return null;
  const now = new Date();
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const link = siteUrl ? `${siteUrl.replace(/\/$/, '')}/movie/${movie.id}` : '';
  const description = [
    `${movie.title} releases today${movie.language ? ` (${movie.language})` : ''}.`,
    movie.sample ? 'Sample catalogue date — labelled sample data.' : 'Release date from TMDB.',
    link ? `Details, trailers and where to watch: ${link}` : '',
  ].filter(Boolean).join('\n');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MovieDiscovery//Release Reminders//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${movie.id}-release@moviediscovery`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${compact(movie.releaseDate)}`,
    `DTEND;VALUE=DATE:${compact(nextDay(movie.releaseDate))}`,
    fold(`SUMMARY:${escapeText(`🎬 ${movie.title} releases today`)}`),
    fold(`DESCRIPTION:${escapeText(description)}`),
    ...(link ? [fold(`URL:${link}`)] : []),
    'BEGIN:VALARM',
    'TRIGGER:-PT9H',
    'ACTION:DISPLAY',
    fold(`DESCRIPTION:${escapeText(`${movie.title} releases today`)}`),
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.join('\r\n')}\r\n`;
}

export const icsFilename = (movie) =>
  `${String(movie?.title || 'film').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'film'}-release.ics`;

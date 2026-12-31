// Clearly labelled SAMPLE catalogue. Every title, date, provider, trivia item
// and news item here is fictional placeholder content used only until a real
// TMDB API key is configured server-side. The UI badges it "Sample data".

import { chennaiTheatresFor } from './chennai-theatres';
import { withTrailer } from './trailers';

const DAY = 86400000;
const inDays = (n) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
const daysAgo = (n) => new Date(Date.now() - n * DAY).toISOString();

const PROVIDER_SETS = [
  { stream: ['StreamFlix (sample)'], rent: ['RentBox (sample)'], buy: ['BuyCinema (sample)'] },
  { stream: ['PrimeView (sample)', 'HotStream (sample)'], rent: ['RentBox (sample)'], buy: [] },
  { stream: ['HotStream (sample)'], rent: [], buy: ['BuyCinema (sample)', 'RentBox (sample)'] },
  { stream: [], rent: ['RentBox (sample)'], buy: ['BuyCinema (sample)'] },
];

function providers(i) {
  const base = PROVIDER_SETS[i % PROVIDER_SETS.length];
  return {
    IN: base,
    US: PROVIDER_SETS[(i + 1) % PROVIDER_SETS.length],
    GB: PROVIDER_SETS[(i + 2) % PROVIDER_SETS.length],
  };
}

// [id, title, year, genres, language, country, rating, runtime, hue, status, ottNew, trending]
const ROWS = [
  ['the-silent-reel', 'The Silent Reel', 1927, ['Drama', 'History'], 'Silent', 'France', 8.4, 94, 36, 'released', false, 42],
  ['midnight-tram', 'Midnight Tram', 1948, ['Noir', 'Crime'], 'English', 'USA', 8.1, 88, 220, 'released', false, 38],
  ['monsoon-letters', 'Monsoon Letters', 1962, ['Romance', 'Drama'], 'Tamil', 'India', 8.7, 132, 160, 'released', true, 71],
  ['the-cartographer', 'The Cartographer', 1974, ['Adventure', 'Drama'], 'Hindi', 'India', 8.2, 141, 28, 'released', false, 55],
  ['neon-harbour', 'Neon Harbour', 1986, ['Action', 'Thriller'], 'Japanese', 'Japan', 7.9, 109, 300, 'released', true, 66],
  ['paper-moons', 'Paper Moons', 1995, ['Comedy', 'Romance'], 'English', 'UK', 7.6, 97, 48, 'released', false, 44],
  ['the-last-projectionist', 'The Last Projectionist', 2003, ['Drama'], 'Italian', 'Italy', 8.8, 118, 18, 'released', true, 83],
  ['signal-and-noise', 'Signal and Noise', 2011, ['Sci-Fi', 'Thriller'], 'English', 'USA', 7.8, 124, 200, 'released', false, 62],
  ['river-of-stars', 'River of Stars', 2016, ['Fantasy', 'Adventure'], 'Tamil', 'India', 8.5, 136, 260, 'released', true, 88],
  ['the-quiet-kitchen', 'The Quiet Kitchen', 2019, ['Drama', 'Family'], 'Malayalam', 'India', 8.9, 112, 90, 'released', true, 91],
  ['echo-protocol', 'Echo Protocol', 2021, ['Action', 'Sci-Fi'], 'English', 'USA', 7.4, 121, 190, 'released', false, 74],
  ['salt-and-cinder', 'Salt and Cinder', 2023, ['Thriller', 'Crime'], 'Hindi', 'India', 8.0, 128, 8, 'released', true, 86],
  ['velvet-city', 'Velvet City', 2024, ['Crime', 'Drama'], 'Tamil', 'India', 8.3, 142, 330, 'now-playing', false, 95],
  ['the-glass-orchard', 'The Glass Orchard', 2025, ['Romance', 'Drama'], 'Telugu', 'India', 7.9, 119, 120, 'now-playing', false, 90],
  ['iron-tide', 'Iron Tide', 2025, ['Action', 'War'], 'Hindi', 'India', 7.7, 148, 210, 'now-playing', false, 93],
  ['aurora-line', 'Aurora Line', 2025, ['Sci-Fi', 'Adventure'], 'English', 'Canada', 8.1, 133, 175, 'now-playing', false, 89],
];

const UPCOMING_ROWS = [
  ['the-ninth-gatekeeper', 'The Ninth Gatekeeper', 18, ['Fantasy', 'Adventure'], 'Tamil', 'India', 24, 130],
  ['harbour-lights', 'Harbour Lights', 32, ['Romance', 'Drama'], 'Malayalam', 'India', 150, 115],
  ['zero-gravity-club', 'Zero Gravity Club', 47, ['Sci-Fi', 'Comedy'], 'English', 'USA', 205, 108],
  ['the-spice-route', 'The Spice Route', 63, ['History', 'Adventure'], 'Hindi', 'India', 32, 152],
  ['midnight-library-cafe', 'Midnight Library Café', 81, ['Drama', 'Fantasy'], 'Japanese', 'Japan', 280, 104],
  ['crown-of-ashes', 'Crown of Ashes', 110, ['Action', 'Fantasy'], 'English', 'UK', 355, 146],
];

const CAST_POOL = [
  'Asha Raman', 'Vikram Sethi', 'Meera Nair', 'Arjun Malhotra', 'Priya Desai',
  'Karthik Iyer', 'Ananya Rao', 'Rohan Kapoor', 'Divya Menon', 'Nikhil Verma',
  'Sara Thomas', 'Imran Sheikh', 'Lakshmi Prasad', 'Dev Patel', 'Kavya Reddy',
];
const DIRECTORS = ['R. Chandran', 'S. Mukherjee', 'L. Fernandes', 'T. Nakamura', 'E. Whitfield', 'M. Krishnan'];

function castFor(i) {
  return [0, 1, 2, 3].map((k) => ({
    name: CAST_POOL[(i * 3 + k) % CAST_POOL.length],
    character: ['Lead', 'Co-lead', 'Supporting', 'Supporting'][k],
  }));
}

function makeMovie(row, i, upcoming = false) {
  const [id, title, yearOrOffset, genres, language, country, ratingOrHue, runtimeOrRuntime, hueMaybe, status, ottNew, trending] = row;
  const releaseDate = upcoming ? inDays(yearOrOffset) : `${yearOrOffset}-06-15`;
  const year = upcoming ? Number(releaseDate.slice(0, 4)) : yearOrOffset;
  const rating = upcoming ? null : ratingOrHue;
  const runtime = upcoming ? runtimeOrRuntime : runtimeOrRuntime;
  const hue = upcoming ? ratingOrHue : hueMaybe;
  // Sample films have no trailer button — no fake video ids or embeds
  // (lib/trailers.js). Sample vote counts are labelled sample data;
  // one title sits below MIN_VOTES to show "Not enough ratings".
  return withTrailer({
    id,
    tmdbId: null,
    title,
    year,
    releaseDate,
    decade: Math.floor(year / 10) * 10,
    genres,
    language,
    country,
    rating,
    voteCount: upcoming ? 0 : (id === 'the-silent-reel' ? 32 : 400 + ((i * 1373) % 24000)),
    runtime,
    hue,
    posterUrl: null,
    backdropUrl: null,
    status: upcoming ? 'upcoming' : status,
    ottNew: Boolean(ottNew),
    // No pinned title in sample mode: the pin is a real TMDB film and a
    // fake sample version must not be invented.
    pinned: false,
    trendingScore: upcoming ? 70 + ((i * 7) % 28) : trending,
    synopsis: upcoming
      ? `Sample synopsis placeholder for “${title}”. A real synopsis from TMDB will appear here once an API key is configured.`
      : `Sample synopsis placeholder for “${title}” (${year}). This fictional catalogue entry demonstrates layout and filters; real TMDB data replaces it when an API key is configured.`,
    cast: castFor(i),
    crew: [
      { name: DIRECTORS[i % DIRECTORS.length], job: 'Director' },
      { name: CAST_POOL[(i + 5) % CAST_POOL.length], job: 'Writer' },
      { name: CAST_POOL[(i + 9) % CAST_POOL.length], job: 'Producer' },
    ],
    trailer: { youtubeId: null, label: 'Sample title — no trailer. Official TMDB trailers embed here when configured.' },
    slate2027: year === 2027,
    providers: providers(i),
    // Chennai theatre list for every movie (live showtimes link out).
    cinemas: chennaiTheatresFor(),
    trivia: [
      {
        text: `Sample trivia placeholder for “${title}”. Real trivia is only published with a verifiable source.`,
        source: 'Sample source (placeholder)',
        sourceUrl: '#',
        sample: true,
      },
    ],
    news: [
      {
        id: `${id}-news-1`,
        title: `Sample update placeholder for “${title}”`,
        source: 'Sample studio channel (placeholder)',
        url: '#',
        timestamp: daysAgo(2 + i),
        verified: false,
        sample: true,
      },
    ],
    sample: true,
  });
}

export const SAMPLE_MOVIES = [
  ...ROWS.map((r, i) => makeMovie(r, i)),
  ...UPCOMING_ROWS.map((r, i) => makeMovie(r, i + ROWS.length, true)),
];

export const SAMPLE_NEWS = SAMPLE_MOVIES.slice(0, 8).map((m, i) => ({
  id: `feed-${m.id}`,
  movieId: m.id,
  movieTitle: m.title,
  title: `Sample official-update placeholder: ${m.title}`,
  source: 'Sample verified source (placeholder)',
  url: '#',
  timestamp: daysAgo(i + 1),
  verified: false,
  sample: true,
}));

export const COUNTRIES = [
  { code: 'IN', name: 'India' },
  { code: 'US', name: 'United States' },
  { code: 'GB', name: 'United Kingdom' },
];

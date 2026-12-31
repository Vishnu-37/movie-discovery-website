// Smoke test: boots the production server (run `npm run build` first) and
// exercises pages + APIs end to end in sample mode.
// Usage: node scripts/smoke-test.mjs
import { spawn } from 'child_process';
import crypto from 'crypto';
import { detectLanguage, chunkText } from '../lib/translate.js';
import { pickBestVideo, withTrailer } from '../lib/trailers.js';
import { MIN_VOTES } from '../lib/config.js';
import { ratingLabel, releaseLabel, formatVoteCount, formatLastUpdated } from '../lib/movie-display.js';
import { buildReleaseIcs } from '../lib/ics.js';
import { filterByPreferences, ottServiceForProvider } from '../lib/preferences.js';
import { suggestTonight } from '../lib/tonight.js';
import { readFileSync } from 'fs';
import { pickPersonMatches, personCreditMovies, mergeMoviesById } from '../lib/search.js';
import { normalizeMovieImages, sortPosterImages, posterLanguageLabel } from '../lib/posters.js';
import {
  store, createUser, createPasswordReset, resetPasswordWithToken,
  authenticate, findOrCreateGoogleUser, googleConfigured,
} from '../lib/store.js';

const PORT = 3107;
const BASE = `http://127.0.0.1:${PORT}`;
const CRON_SECRET = 'smoke-test-secret';
let passed = 0;
let failed = 0;

function check(name, ok, extra = '') {
  if (ok) { passed += 1; console.log(`  ✓ ${name}`); }
  else { failed += 1; console.log(`  ✗ ${name} ${extra}`); }
}

async function req(path, options = {}) {
  const res = await fetch(BASE + path, options);
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* html */ }
  return { status: res.status, text, json, headers: res.headers };
}

const ADMIN_EMAIL = 'owner@example.com';
const ADMIN_PASSWORD = 'owner-password-123';
const ADMIN_PASSWORD_HASH = `smoke-salt:${crypto.scryptSync(ADMIN_PASSWORD, 'smoke-salt', 64).toString('hex')}`;
const server = spawn('npx', ['next', 'start', '-p', String(PORT), '-H', '127.0.0.1'], {
  env: {
    ...process.env, PORT: String(PORT), CRON_SECRET,
    ADMIN_EMAIL, ADMIN_PASSWORD_HASH, ADMIN_NAME: 'Site Owner',
    GOOGLE_CLIENT_ID: 'smoke-google-client-id', GOOGLE_CLIENT_SECRET: 'smoke-google-secret',
    TMDB_API_KEY: '', TMDB_READ_ACCESS_TOKEN: '', DATABASE_URL: '',
  },
  stdio: 'ignore',
  detached: true,
});

try {
  for (let i = 0; i < 60; i += 1) {
    try {
      const h = await req('/api/health');
      if (h.status === 200) break;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 1000));
  }

  const health = await req('/api/health');
  check('health ok + sample mode', health.json?.ok === true && health.json?.dataMode === 'sample', JSON.stringify(health.json));

  const home = await req('/');
  check('home renders sections', home.status === 200 && home.text.includes('Trending') && home.text.includes('Now in theatres') && home.text.includes('Latest official updates'));
  check('home labels sample data + attribution', home.text.includes('Sample data') && home.text.includes('JustWatch'));
  // Sample mode has no pinned title (the Irandu Vaanam pin is live-TMDB
  // only); trending must still rank by score with Velvet City as hero.
  check('home trending hero by score in sample mode (no pin)', home.text.includes('Trending #1:') && home.text.includes('Velvet City') && !home.text.includes('Irandu Vaanam'));

  const library = await req('/library');
  check('library renders filters', library.status === 200 && library.text.includes('Decade') && library.text.includes('found'));
  // Vishnu's theme: deep purple/gold/cream vars, Karla + Limelight,
  // .movies poster grid + .movie-card hover lift in the built CSS.
  const cssHref = (home.text.match(/href="([^"]+\.css)"/) || [])[1];
  const css = cssHref ? (await req(cssHref)).text.toLowerCase() : '';
  check('theme: purple/gold/cream vars, Karla+Limelight, movies grid + card hover',
    library.text.includes('class="movies') && library.text.includes('movie-card') &&
    css.includes('--bg:#24122e') && css.includes('--gold:#ffc857') &&
    css.includes('--text:#fff6e5') && css.includes('karla') && css.includes('limelight') &&
    css.includes('minmax(180px,1fr)') && css.includes('translatey(-6px)'));
  const filtered = await req('/library?language=Tamil&genre=Drama');
  check('library filter narrows results', filtered.status === 200 && filtered.text.includes('Monsoon Letters') && !filtered.text.includes('Neon Harbour'));

  const search = await req('/api/search?q=velvet');
  check('search index finds Velvet City', search.json?.results?.[0]?.id === 'velvet-city');
  const searchFilter = await req('/api/search?decade=1960');
  check('search decade filter', searchFilter.json?.results?.every((m) => m.decade === 1960) && searchFilter.json.count >= 1);
  const searchRating = await req('/api/search?minRating=8.8');
  check('search rating filter', searchRating.json?.results?.every((m) => m.rating >= 8.8));

  // Actor-name search (sample mode: cast is on catalogue items; live mode
  // resolves the person via TMDB /search/person + movie_credits because
  // TMDB list items carry no cast).
  const actorSearch = await req('/api/search?q=Asha%20Raman');
  check('actor search returns that actor\'s films, tagged + grouped first',
    actorSearch.json?.actor?.name === 'Asha Raman' && actorSearch.json.actorCount >= 1 &&
    actorSearch.json.results.slice(0, actorSearch.json.actorCount)
      .every((m) => m.matchedActor?.name === 'Asha Raman' &&
        m.cast.some((c) => c.name === 'Asha Raman')));
  const actorPartial = await req('/api/search?q=asha');
  check('actor search: partial first name still matches',
    actorPartial.json?.actor?.name === 'Asha Raman' && actorPartial.json.actorCount >= 1);
  const actorLibrary = await req('/library?q=Asha%20Raman');
  check('library: "Movies with <actor>" section + card badge',
    actorLibrary.status === 200 && actorLibrary.text.includes('Movies with Asha Raman') &&
    actorLibrary.text.includes('with Asha Raman'));
  const suggest = await req('/api/search/suggest?q=asha');
  check('search suggestions include actor names',
    suggest.json?.suggestions?.includes('Asha Raman'));

  // Pure-helper fixtures for the live TMDB actor path (no key needed).
  const people = [
    { id: 1, name: 'Vijay', popularity: 40, known_for_department: 'Acting' },
    { id: 2, name: 'Vijay Sethupathi', popularity: 35, known_for_department: 'Acting' },
    { id: 3, name: 'Vijay Deverakonda', popularity: 30, known_for_department: 'Acting' },
    { id: 4, name: 'Rajinikanth', popularity: 45, known_for_department: 'Acting' },
  ];
  check('pickPersonMatches: exact mononym wins, other Vijays not merged',
    pickPersonMatches(people, 'Vijay').map((p) => p.id).join() === '1' &&
    pickPersonMatches(people, 'rajini')[0]?.id === 4 &&
    pickPersonMatches(people, 'Vijay Sethupathi')[0]?.id === 2 &&
    pickPersonMatches(people, 'zzzz').length === 0);
  const creditMovies = personCreditMovies(
    { id: 1, name: 'Vijay' },
    [
      { id: 10, title: 'Leo', character: 'Parthiban', popularity: 90, release_date: '2023-10-19' },
      { id: 11, title: 'Old Film', character: 'Hero', popularity: 5, release_date: '1996-01-01' },
      { id: 10, title: 'Leo', character: 'Parthiban', popularity: 80, release_date: '2023-10-19' },
      { id: 12, title: 'Adult Entry', adult: true, popularity: 99 },
      { id: 13, popularity: 99 },
    ],
    (credit) => ({ id: `tmdb-${credit.id}`, title: credit.title, cast: [] })
  );
  check('personCreditMovies: deduped, adult/untitled dropped, popular first, actor tagged',
    creditMovies.length === 2 && creditMovies[0].id === 'tmdb-10' &&
    creditMovies[0].matchedActor.name === 'Vijay' &&
    creditMovies[0].cast[0].character === 'Parthiban');
  const merged = mergeMoviesById(
    [{ id: 'tmdb-10', title: 'Leo', cast: [] }, { id: 'tmdb-99', title: 'Other', cast: [] }],
    creditMovies
  );
  check('mergeMoviesById: dedupes and enriches cast-less catalogue item with actor tag',
    merged.length === 3 &&
    merged.find((m) => m.id === 'tmdb-10')?.matchedActor?.name === 'Vijay');

  const movie = await req('/movie/velvet-city');
  check('movie page: cast, trivia+source, news, where-to-watch',
    movie.status === 200 && movie.text.includes('Cast') && movie.text.includes('Trivia') && movie.text.includes('News timeline') && movie.text.includes('In theatres'));
  check('movie page: no fake trailer embed in sample mode', !movie.text.includes('youtube-nocookie.com/embed'));
  // Official Posters gallery: sample titles have no TMDB artwork, so the
  // section is hidden entirely — never fake posters.
  check('movie page: Official Posters hidden in sample mode (no fake artwork)',
    !movie.text.includes('Official Posters'));
  const posterFixture = normalizeMovieImages({
    posters: [
      { file_path: '/fr.jpg', iso_639_1: 'fr', width: 2000, height: 3000, vote_average: 9.9, vote_count: 99 },
      { file_path: '/ta.jpg', iso_639_1: 'ta', width: 1000, height: 1500, vote_average: 5.0, vote_count: 2 },
      { file_path: '/en-low.jpg', iso_639_1: 'en', width: 500, height: 750, vote_average: 5.0, vote_count: 1 },
      { file_path: '/en-high.jpg', iso_639_1: 'en', width: 2000, height: 3000, vote_average: 8.0, vote_count: 40 },
      { file_path: '/textless.jpg', iso_639_1: null, width: 2000, height: 3000, vote_average: 7.0, vote_count: 10 },
      { file_path: '/en-high.jpg', iso_639_1: 'en', width: 2000, height: 3000, vote_average: 8.0, vote_count: 40 },
      { file_path: null, iso_639_1: 'en' },
      { iso_639_1: 'en' },
    ],
    backdrops: [
      { file_path: '/bd.jpg', iso_639_1: null, width: 3840, height: 2160, vote_average: 8.0, vote_count: 5 },
    ],
  });
  check('posters: preferred languages + votes first, deduped, invalid dropped',
    posterFixture.posters.map((p) => p.filePath).join(',') ===
      '/en-high.jpg,/textless.jpg,/en-low.jpg,/ta.jpg,/fr.jpg' &&
    posterFixture.posters[0].thumbUrl === 'https://image.tmdb.org/t/p/w342/en-high.jpg' &&
    posterFixture.posters[0].fullUrl === 'https://image.tmdb.org/t/p/original/en-high.jpg' &&
    posterFixture.posters[0].languageLabel === 'English' &&
    posterFixture.posters[3].languageLabel === 'Tamil' &&
    posterFixture.backdrops.length === 1 &&
    posterFixture.backdrops[0].thumbUrl === 'https://image.tmdb.org/t/p/w780/bd.jpg');
  check('posters: empty/missing payload handled, labels sane',
    normalizeMovieImages(null).posters.length === 0 &&
    normalizeMovieImages({}).backdrops.length === 0 &&
    sortPosterImages(undefined).length === 0 &&
    posterLanguageLabel(null) === 'Textless' && posterLanguageLabel('ml') === 'Malayalam');
  check('movie page: Chennai theatres + live showtime links, no sample showtimes',
    movie.text.includes('Chennai theatres') && movie.text.includes('PVR VR Chennai') &&
    movie.text.includes('Anna Nagar') && !movie.text.includes('Sample showtimes') &&
    movie.text.includes('Check live showtimes on BookMyShow (Chennai)') &&
    movie.text.includes('https://in.bookmyshow.com/explore/movies-chennai') &&
    movie.text.includes('Check live showtimes on District') &&
    movie.text.includes('https://www.district.in/movies'));
  // A released (not now-playing) film must also get the Chennai theatre
  // list + live showtime links, alongside its OTT stream/rent/buy info.
  const released = await req('/movie/monsoon-letters');
  check('released movie page: Chennai theatres + live links + OTT info',
    released.status === 200 && released.text.includes('Chennai theatres') &&
    released.text.includes('Sathyam Cinemas') && !released.text.includes('Sample showtimes') &&
    released.text.includes('Check live showtimes on BookMyShow (Chennai)') &&
    released.text.includes('stream'));
  const moviesApi = await req('/api/movies');
  check('catalog: every movie has 8 Chennai cinemas, no sample times',
    moviesApi.json?.movies?.length > 0 &&
    moviesApi.json.movies.every((m) => m.cinemas?.length === 8 &&
      m.cinemas.every((c) => c.city === 'Chennai' && c.name && c.area &&
        !('shows' in c) && !('sample' in c) && !('bookingUrl' in c))));

  // YouTube trailer links for all films
  check('trailer ranking: official Trailer > Trailer > official Teaser > Teaser > Clip',
    pickBestVideo([
      { site: 'YouTube', type: 'Clip', official: true, key: 'clip' },
      { site: 'YouTube', type: 'Teaser', official: true, key: 'teaser' },
      { site: 'YouTube', type: 'Trailer', official: false, key: 'trailer' },
      { site: 'YouTube', type: 'Trailer', official: true, key: 'official-trailer' },
      { site: 'Vimeo', type: 'Trailer', official: true, key: 'vimeo' },
    ])?.key === 'official-trailer' &&
    pickBestVideo([{ site: 'YouTube', type: 'Teaser', official: false, key: 't' }])?.key === 't' &&
    pickBestVideo([]) === null && pickBestVideo([{ site: 'Vimeo', type: 'Trailer', key: 'v' }]) === null);
  check('no trailer without a TMDB video (no search fallback, no invented id)',
    withTrailer({ title: 'X', year: 2027, trailer: { youtubeId: null } }).trailerUrl === null &&
    withTrailer({ title: 'X', year: 2027, trailer: { youtubeId: null } }).trailerType === null &&
    withTrailer({ title: 'X', year: 2027, trailer: { youtubeId: 'abc123' } }).trailerUrl ===
      'https://www.youtube.com/watch?v=abc123');
  check('catalog API: sample movies have voteCount and no trailer/search URL',
    moviesApi.json.movies.every((m) =>
      'voteCount' in m && m.trailerUrl === null && m.trailerType === null &&
      m.youtubeKey === null));
  check('movie page: no YouTube search link, honest no-trailer fallback',
    !movie.text.includes('youtube.com/results') &&
    !movie.text.includes('Find trailer on YouTube') &&
    movie.text.includes('No trailer') || movie.text.includes('no trailer'));
  const trailerApi = await req('/api/movies/velvet-city/trailer');
  check('trailer API: sample title returns null (button stays hidden)',
    trailerApi.status === 200 && trailerApi.json?.trailer === null);
  const providersApi = await req('/api/movies/velvet-city/providers');
  check('providers API: sample title returns null (unknown, not invented)',
    providersApi.status === 200 && providersApi.json?.providers === null);
  check('home: no YouTube search URLs anywhere + 2027 slate banner',
    !home.text.includes('youtube.com/results') &&
    home.text.includes('2027 Release Slate') && home.text.includes('/upcoming#slate-2027'));

  const upcoming = await req('/upcoming');
  check('upcoming: release countdown + remind me', upcoming.status === 200 && /in \d+ days|Releases tomorrow/.test(upcoming.text) && upcoming.text.includes('Sample data'));
  const slateCount = moviesApi.json.movies.filter((m) => m.slate2027).length;
  check('upcoming: 2027 slate section with announced count matching catalog',
    upcoming.text.includes('id="slate-2027"') &&
    upcoming.text.includes('2027 Release Slate — announced films') &&
    upcoming.text.includes(`${slateCount} announced 2027 film`));
  check('upcoming slate: month groups + trailer + remind (or honest empty state)',
    slateCount === 0
      ? upcoming.text.includes('No announced 2027 films yet')
      : /(January|February|March|April|May|June|July|August|September|October|November|December) 2027/.test(upcoming.text) &&
        !upcoming.text.includes('youtube.com/results') && upcoming.text.includes('Remind me') &&
        moviesApi.json.movies.filter((m) => m.slate2027).every((m) => upcoming.text.includes(m.title)));
  const library2027 = await req('/library?year=2027');
  check('library: 2027 year filter includes slate films only',
    library2027.status === 200 &&
    (slateCount === 0 || library2027.text.includes(`${slateCount} film`)) &&
    (slateCount === 0 || library.text.includes('value="2027"')));


  // --- Phase 1: trust & polish -------------------------------------------
  check('MIN_VOTES config is 50 and rating label honours it',
    MIN_VOTES === 50 &&
    ratingLabel({ rating: 9.0, voteCount: 3, status: 'released', releaseDate: '2020-01-01' }) === 'Not enough ratings' &&
    ratingLabel({ rating: 7.8, voteCount: 12345, status: 'released', releaseDate: '2020-01-01' }) === '★ 7.8 (12.3k votes)' &&
    formatVoteCount(999) === '999' && formatVoteCount(250000) === '2.5L');
  const future = new Date(Date.now() + 12 * 86400000).toISOString().slice(0, 10);
  check('unreleased: rating hidden, countdown shown; TBA has no invented date',
    ratingLabel({ rating: 8.5, voteCount: 5000, status: 'upcoming', releaseDate: future }) === null &&
    /in 1[12] days/.test(releaseLabel({ status: 'upcoming', releaseDate: future })) &&
    releaseLabel({ status: 'upcoming', releaseDate: null }) === 'Date to be announced' &&
    releaseLabel({ status: 'upcoming', releaseDate: '2027' }) === 'Date to be announced');
  check('cards: vote counts shown, below-threshold film says Not enough ratings',
    home.text.includes('votes)') && library.text.includes('Not enough ratings'));
  check('last updated: real IST date+time in header, never a dash',
    /Last updated: (<!-- -->)?\d{1,2} \w{3} \d{4}, \d{1,2}:\d{2} (am|pm) IST/.test(home.text) &&
    formatLastUpdated('2026-12-31T14:35:00.000Z').includes('31 Dec 2026'));
  const updatesApi = await req('/api/updates');
  check('updates API: real lastUpdated timestamp',
    !Number.isNaN(Date.parse(updatesApi.json?.lastUpdated || '')));
  check('latest official updates: section only rendered when news exists',
    readFileSync(new URL('../app/page.js', import.meta.url), 'utf8').includes('news.length > 0') &&
    home.text.includes('Latest official updates')); // sample mode has labelled sample news

  // --- Phase 2: preferences, row cap, card extras -------------------------
  check('preferences: language + OTT filtering, unknown providers not excluded',
    ottServiceForProvider('Amazon Prime Video') === 'Prime Video' &&
    filterByPreferences([
      { title: 'A', language: 'Tamil', providers: { IN: { stream: ['Netflix'] } } },
      { title: 'B', language: 'Hindi', providers: { IN: { stream: ['Netflix'] } } },
      { title: 'C', language: 'Tamil', providers: { IN: { stream: ['Zee5'] } } },
      { title: 'D', language: 'Tamil', providers: {} },
    ], { languages: ['Tamil'], ott: ['Netflix'] }).map((m) => m.title).join() === 'A,D');
  check('home: preferences picker + tonight banner + view-all rows',
    home.text.includes('Your languages') && home.text.includes('What should I watch tonight?') &&
    home.text.includes('View all'));
  check('cards: watchlist button + book tickets on now-playing films',
    home.text.includes('Watchlist') && home.text.includes('🎟 Book tickets') &&
    home.text.includes('in.bookmyshow.com') && home.text.includes('district.in'));

  // --- Phase 3: tonight, ics, eras ----------------------------------------
  const tonightFixture = suggestTonight([
    { id: 'a', title: 'Fun', language: 'Tamil', genres: ['Comedy'], rating: 8, voteCount: 5000, runtime: 95, status: 'released', releaseDate: '2024-01-01', trendingScore: 80, providers: { IN: { stream: ['Netflix'] } } },
    { id: 'b', title: 'Dark', language: 'Tamil', genres: ['Thriller'], rating: 8.5, voteCount: 9000, runtime: 140, status: 'released', releaseDate: '2024-01-01', trendingScore: 90, providers: { IN: { stream: ['Netflix'] } } },
    { id: 'c', title: 'Soon', language: 'Tamil', genres: ['Comedy'], rating: 9, voteCount: 9000, runtime: 90, status: 'upcoming', releaseDate: future, trendingScore: 99, providers: { IN: { stream: ['Netflix'] } } },
  ], { mood: 'comedy', language: 'Tamil', runtime: 'short', platform: 'Netflix' });
  check('tonight fixture: mood/language/runtime/platform match with reasons, unreleased excluded',
    tonightFixture.picks.length === 1 && tonightFixture.picks[0].movie.id === 'a' &&
    tonightFixture.picks[0].reasons.some((r) => r.includes('Netflix')));
  const tonightPage = await req('/tonight');
  check('tonight page renders picker', tonightPage.status === 200 &&
    tonightPage.text.includes('What should I watch tonight?') && tonightPage.text.includes('Suggest 3 films'));
  const tonightApi = await req('/api/tonight?mood=emotional&language=Tamil&runtime=any');
  check('tonight API returns up to 3 picks with reasons',
    tonightApi.status === 200 && tonightApi.json.picks.length >= 1 &&
    tonightApi.json.picks.length <= 3 &&
    tonightApi.json.picks.every((p) => p.reasons.length > 0));
  const ics = buildReleaseIcs({ id: 'x', title: 'Test Film', releaseDate: '2027-01-08', language: 'Tamil' }, 'https://example.com');
  check('ics: valid all-day event; TBA returns null',
    ics.includes('BEGIN:VCALENDAR') && ics.includes('DTSTART;VALUE=DATE:20270108') &&
    ics.includes('DTEND;VALUE=DATE:20270109') && ics.includes('SUMMARY:') &&
    buildReleaseIcs({ id: 'y', title: 'TBA Film', releaseDate: null }) === null);
  const upcomingSample = moviesApi.json.movies.find((m) => m.status === 'upcoming' && m.releaseDate);
  const icsRoute = await req(`/api/movies/${upcomingSample.id}/calendar`);
  check('ics route: downloadable calendar file for dated upcoming film',
    icsRoute.status === 200 && icsRoute.text.includes('BEGIN:VCALENDAR') &&
    (icsRoute.headers.get('content-type') || '').includes('text/calendar'));
  check('upcoming: add-to-calendar links present',
    upcoming.text.includes('Add to calendar (.ics)'));
  const erasPage = await req('/eras');
  check('eras page: decade sections with highlights + nav link',
    erasPage.status === 200 && erasPage.text.includes('Browse by era') &&
    erasPage.text.includes('Highlight:') && /19\d0s|20\d0s/.test(erasPage.text) &&
    home.text.includes('/eras'));

  const where = await req('/where-to-watch');
  check('where-to-watch: India default + stream/rent/buy', where.status === 200 && where.text.includes('India') && where.text.includes('stream'));
  check('where-to-watch: Chennai theatres + live showtime links, no sample showtimes',
    where.text.includes('Chennai theatres') && where.text.includes('PVR VR Chennai') &&
    !where.text.includes('Sample showtimes') &&
    where.text.includes('Check live showtimes on BookMyShow (Chennai)') &&
    where.text.includes('Check live showtimes on District'));

  // Login page: professional, nothing pre-filled, no demo credentials
  const loginPage = await req('/login');
  check('login page: no demo credentials anywhere',
    loginPage.status === 200 && !loginPage.text.includes('demo1234') &&
    !loginPage.text.includes('demo@moviediscovery.in') && !/demo/i.test(loginPage.text));
  check('home: no Admin nav for signed-out visitors', !home.text.includes('>Admin<'));
  check('login page: Forgot password? link + Continue with Google (env configured)',
    loginPage.text.includes('Forgot password?') && loginPage.text.includes('/forgot-password') &&
    loginPage.text.includes('Continue with Google') && loginPage.text.includes('/api/auth/google'));
  const forgotPage = await req('/forgot-password');
  check('forgot-password page renders email form',
    forgotPage.status === 200 && forgotPage.text.includes('Forgot your password?') &&
    forgotPage.text.includes('Send reset link'));
  const privacyPage = await req('/privacy');
  check('privacy page renders policy + contact + date, footer + login links',
    privacyPage.status === 200 && privacyPage.text.includes('Privacy Policy') &&
    privacyPage.text.includes('Last updated: 31 December 2026') &&
    privacyPage.text.includes('vishnuvignesh239@gmail.com') &&
    privacyPage.text.includes('Continue with Google') &&
    privacyPage.text.includes('do not sell') &&
    home.text.includes('href="/privacy"') && home.text.includes('Privacy Policy') &&
    loginPage.text.includes('href="/privacy"'));
  const resetNoToken = await req('/reset-password');
  const resetWithToken = await req('/reset-password?token=smoke-token');
  check('reset-password page: missing-token state + new-password form',
    resetNoToken.text.includes('Reset link missing') &&
    resetWithToken.text.includes('Choose a new password') &&
    resetWithToken.text.includes('Confirm new password'));

  // Google OAuth start/callback (dummy creds; flow not completed)
  const googleStart = await req('/api/auth/google?next=/watchlist', { redirect: 'manual' });
  const googleLocation = googleStart.headers.get('location') || '';
  const googleParams = new URL(googleLocation).searchParams;
  check('google start: redirects to accounts.google.com with exact redirect_uri + state cookie',
    [302, 303, 307, 308].includes(googleStart.status) &&
    googleLocation.startsWith('https://accounts.google.com/o/oauth2/v2/auth?') &&
    googleParams.get('client_id') === 'smoke-google-client-id' &&
    googleParams.get('redirect_uri') === `${BASE}/api/auth/google/callback` &&
    googleParams.get('scope') === 'openid email profile' &&
    Boolean(googleParams.get('state')) &&
    (googleStart.headers.get('set-cookie') || '').includes('mdw_google_state='));
  const googleBadState = await req('/api/auth/google/callback?code=x&state=wrong', { redirect: 'manual' });
  check('google callback rejects bad state -> /login?error=google',
    [302, 303, 307, 308].includes(googleBadState.status) &&
    (googleBadState.headers.get('location') || '').includes('/login?error=google'));
  const googleEvilNext = await req('/api/auth/google?next=https://evil.example.com', { redirect: 'manual' });
  check('google start: external next not honoured (state cookie only, safe next stored)',
    !(googleEvilNext.headers.get('set-cookie') || '').includes('evil.example.com'));

  // Google button hidden when env not configured (second instance, no creds)
  const server2 = spawn('npx', ['next', 'start', '-p', '3108', '-H', '127.0.0.1'], {
    env: { ...process.env, PORT: '3108', GOOGLE_CLIENT_ID: '', GOOGLE_CLIENT_SECRET: '' },
    stdio: 'ignore', detached: true,
  });
  try {
    let login2 = null;
    for (let i = 0; i < 30; i += 1) {
      try {
        const r = await fetch('http://127.0.0.1:3108/login');
        if (r.status === 200) { login2 = await r.text(); break; }
      } catch { /* not up yet */ }
      await new Promise((r) => setTimeout(r, 1000));
    }
    const start2 = await fetch('http://127.0.0.1:3108/api/auth/google', { redirect: 'manual' });
    check('google button hidden + start disabled without env',
      Boolean(login2) && !login2.includes('Continue with Google') &&
      login2.includes('Forgot password?') &&
      (start2.headers.get('location') || '').includes('/login?error=google'));
  } finally {
    try { process.kill(-server2.pid, 'SIGTERM'); } catch { server2.kill('SIGTERM'); }
  }

  // Forgot/reset password: unit flow against the store (no API token leak)
  process.env.ADMIN_EMAIL = ADMIN_EMAIL;
  createUser('Reset Tester', 'reset-unit@example.com', 'old-password-1');
  const oldSession = authenticate('reset-unit@example.com', 'old-password-1');
  const issued = createPasswordReset('reset-unit@example.com');
  check('reset token issued; only its SHA-256 hash is stored',
    Boolean(issued?.token) && !(issued.token in store.passwordResets) &&
    Object.values(store.passwordResets).some((e) => e.userId === issued.user.id && e.expiresAt > Date.now()));
  check('reset with wrong token rejected',
    Boolean(resetPasswordWithToken('not-the-token', 'new-password-1').error));
  const resetDone = resetPasswordWithToken(issued.token, 'new-password-1');
  check('reset succeeds; old password + old sessions invalidated, new password works',
    Boolean(resetDone.user) &&
    authenticate('reset-unit@example.com', 'old-password-1') === null &&
    Boolean(authenticate('reset-unit@example.com', 'new-password-1')) &&
    store.sessions[oldSession.token] === undefined);
  check('reset token is single-use (reuse rejected)',
    Boolean(resetPasswordWithToken(issued.token, 'another-password-1').error));
  const issued2 = createPasswordReset('reset-unit@example.com');
  for (const entry of Object.values(store.passwordResets)) {
    if (entry.userId === issued2.user.id) entry.expiresAt = Date.now() - 1000;
  }
  check('expired reset token rejected',
    Boolean(resetPasswordWithToken(issued2.token, 'another-password-1').error));
  check('no reset token for unknown email or admin email',
    createPasswordReset('nobody@example.com') === null &&
    createPasswordReset(ADMIN_EMAIL) === null);
  // Google account create/link (unit; OAuth itself needs real Google)
  const gUser = findOrCreateGoogleUser({ email: 'g@example.com', name: 'G User', googleId: 'g-1' });
  const gAgain = findOrCreateGoogleUser({ email: 'g@example.com', name: 'Other Name', googleId: 'g-1' });
  store.users.push({ id: 'unit-admin', name: 'Owner', email: 'unit-admin@example.com', passwordHash: 'x:y', role: 'admin' });
  const gAdmin = findOrCreateGoogleUser({ email: 'unit-admin@example.com', name: 'Owner', googleId: 'g-2' });
  check('google user: created as user, linked by email, admin role preserved',
    gUser.role === 'user' && gAgain.id === gUser.id &&
    gAdmin.id === 'unit-admin' && gAdmin.role === 'admin' && gAdmin.googleId === 'g-2');
  process.env.GOOGLE_CLIENT_ID = 'x'; process.env.GOOGLE_CLIENT_SECRET = 'y';
  const configuredWhenSet = googleConfigured();
  delete process.env.GOOGLE_CLIENT_ID; delete process.env.GOOGLE_CLIENT_SECRET;
  check('googleConfigured reflects env', configuredWhenSet === true && googleConfigured() === false);

  // Auth: demo admin is gone, signup creates a normal user
  const demoLogin = await req('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'demo@moviediscovery.in', password: 'demo1234' }) });
  check('legacy demo login rejected (not admin, not a user)', demoLogin.status === 401);
  const badLogin = await req('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'reviewer@example.com', password: 'wrong-password' }) });
  check('wrong password rejected', badLogin.status === 401);
  const signup = await req('/api/auth/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Test Reviewer', email: 'reviewer@example.com', password: 'reviewer-password' }) });
  const cookie = (signup.headers.get('set-cookie') || '').split(';')[0];
  check('signup + session cookie, role is user (never admin)',
    signup.status === 201 && cookie.startsWith('mdw_session=') && signup.json?.user?.role === 'user');
  const auth = { 'Content-Type': 'application/json', Cookie: cookie };

  // Forgot password API: enumeration-safe, never leaks token/link
  const forgotExisting = await req('/api/auth/forgot-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'reviewer@example.com' }) });
  const forgotUnknown = await req('/api/auth/forgot-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'ghost@example.com' }) });
  const forgotAdmin = await req('/api/auth/forgot-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: ADMIN_EMAIL }) });
  check('forgot-password: identical generic response for existing/unknown/admin, no token leaked',
    forgotExisting.status === 200 && forgotUnknown.status === 200 && forgotAdmin.status === 200 &&
    forgotExisting.json?.message === forgotUnknown.json?.message &&
    forgotUnknown.json?.message === forgotAdmin.json?.message &&
    /If an account exists/.test(forgotExisting.json?.message || '') &&
    !JSON.stringify(forgotExisting.json).includes('token') &&
    !JSON.stringify(forgotExisting.json).includes('reset-password?'));
  const resetBadToken = await req('/api/auth/reset-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: 'bogus', password: 'long-enough-1' }) });
  const resetShort = await req('/api/auth/reset-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: 'bogus', password: 'short' }) });
  check('reset-password API: invalid token + short password rejected',
    resetBadToken.status === 400 && /invalid or has expired/.test(resetBadToken.json?.error || '') &&
    resetShort.status === 400);

  const wl = await req('/api/watchlist', { method: 'POST', headers: auth, body: JSON.stringify({ movieId: 'velvet-city' }) });
  check('watchlist add', wl.json?.added === true);
  const rating = await req('/api/ratings', { method: 'POST', headers: auth, body: JSON.stringify({ movieId: 'velvet-city', stars: 5 }) });
  check('rating saved', rating.json?.ratings?.['velvet-city'] === 5);
  const alert = await req('/api/alerts', { method: 'POST', headers: auth, body: JSON.stringify({ movieId: 'velvet-city', type: 'ott' }) });
  check('OTT alert set', alert.json?.added === true);
  const reminder = await req('/api/reminders', { method: 'POST', headers: auth, body: JSON.stringify({ movieId: 'the-ninth-gatekeeper' }) });
  check('release reminder set', reminder.json?.added === true);
  const me = await req('/api/auth/me', { headers: { Cookie: cookie } });
  check('me reflects watchlist/ratings/alerts/reminders, no password hash',
    me.json?.watchlist?.includes('velvet-city') && me.json?.ratings?.['velvet-city'] === 5 &&
    me.json?.alerts?.length === 1 && me.json?.reminders?.length === 1 &&
    !JSON.stringify(me.json).includes('passwordHash'));
  const watchlistPage = await req('/watchlist', { headers: { Cookie: cookie } });
  check('watchlist page shows saved film', watchlistPage.status === 200 && watchlistPage.text.includes('Velvet City'));

  // Admin visible only to the env-configured owner
  const adminSignedOut = await req('/admin');
  check('admin page blocked signed-out (no controls leaked)',
    adminSignedOut.status === 200 && !adminSignedOut.text.includes('Verify news') &&
    adminSignedOut.text.includes('isn'));
  const adminApiSignedOut = await req('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'verify-news', newsId: 'x', verified: true }) });
  check('admin API 403 signed-out', adminApiSignedOut.status === 403);
  const adminAsUser = await req('/admin', { headers: { Cookie: cookie } });
  check('admin page blocked for normal user', !adminAsUser.text.includes('Verify news'));
  const adminApiAsUser = await req('/api/admin', { method: 'POST', headers: auth, body: JSON.stringify({ action: 'verify-news', newsId: 'x', verified: true }) });
  check('admin API 403 for normal user', adminApiAsUser.status === 403);
  const adminLogin = await req('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }) });
  const adminCookie = (adminLogin.headers.get('set-cookie') || '').split(';')[0];
  check('env-bootstrapped admin can sign in with admin role',
    adminLogin.status === 200 && adminLogin.json?.user?.role === 'admin' && adminCookie.startsWith('mdw_session='));
  const adminAuth = { 'Content-Type': 'application/json', Cookie: adminCookie };
  const adminPage = await req('/admin', { headers: { Cookie: adminCookie } });
  check('admin page for owner', adminPage.status === 200 && adminPage.text.includes('Verify news'));
  const trivia = await req('/api/admin', { method: 'POST', headers: adminAuth, body: JSON.stringify({ action: 'set-trivia', movieId: 'velvet-city', trivia: [{ text: 'Smoke-test trivia with source.', source: 'Smoke Test Source', sourceUrl: 'https://example.com/source' }] }) });
  check('admin trivia edit saved', trivia.json?.ok === true);
  const movieAfter = await req('/movie/velvet-city');
  check('admin trivia reflects on movie page', movieAfter.text.includes('Smoke-test trivia with source.'));
  check('movie page has Reviews section', movieAfter.text.includes('Reviews'));
  const unsourced = await req('/api/admin', { method: 'POST', headers: adminAuth, body: JSON.stringify({ action: 'set-trivia', movieId: 'velvet-city', trivia: [{ text: 'No source here.' }] }) });
  check('unsourced trivia rejected', unsourced.status === 400);
  const verify = await req('/api/admin', { method: 'POST', headers: adminAuth, body: JSON.stringify({ action: 'verify-news', newsId: 'feed-the-silent-reel', verified: true }) });
  check('admin news verification saved', verify.json?.ok === true);

  // Reviews under the film
  const reviewAnon = await req('/api/movies/velvet-city/reviews', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rating: 5, text: 'Anonymous review' }) });
  check('review create requires sign-in', reviewAnon.status === 401);
  const longText = `A sweeping, gorgeous film. ${'The second half is unforgettable and the music stays with you. '.repeat(40)}`;
  const created = await req('/api/movies/velvet-city/reviews', { method: 'POST', headers: auth, body: JSON.stringify({ rating: 5, text: longText, captions: ['Spoiler ahead', 'Must watch', 'My custom caption'] }) });
  check('review created: limitless text, captions incl. spoiler + custom',
    created.status === 201 && created.json?.count === 1 && created.json?.average === 5 &&
    created.json.reviews[0].captions.includes('Spoiler ahead') &&
    created.json.reviews[0].captions.includes('My custom caption') &&
    created.json.reviews[0].text.length > 2000 && created.json.reviews[0].isMine === true);
  check('public reviews expose no emails or password hashes',
    !JSON.stringify(created.json).includes('@example.com') &&
    !JSON.stringify(created.json).includes('passwordHash'));
  const duplicate = await req('/api/movies/velvet-city/reviews', { method: 'POST', headers: auth, body: JSON.stringify({ rating: 1, text: 'Second review' }) });
  check('one review per user per film (second create 409)', duplicate.status === 409);
  const edited = await req('/api/movies/velvet-city/reviews', { method: 'PUT', headers: auth, body: JSON.stringify({ rating: 4, text: 'Edited: still great, slightly long.', captions: ['Great music'] }) });
  check('edit own review updates rating/text/captions',
    edited.json?.average === 4 && edited.json.reviews[0].text.includes('Edited:') &&
    edited.json.reviews[0].captions.join() === 'Great music');
  const signup2 = await req('/api/auth/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Second Viewer', email: 'second@example.com', password: 'second-password' }) });
  const cookie2 = (signup2.headers.get('set-cookie') || '').split(';')[0];
  const auth2 = { 'Content-Type': 'application/json', Cookie: cookie2 };
  const created2 = await req('/api/movies/velvet-city/reviews', { method: 'POST', headers: auth2, body: JSON.stringify({ rating: 2, text: 'Not for me, too slow.', captions: ['Slow burn'] }) });
  check('second review: average + count update', created2.json?.count === 2 && created2.json?.average === 3);
  const myReviewId = created2.json.reviews.find((r) => !r.isMine).id;
  const deleteOthers = await req(`/api/movies/velvet-city/reviews?reviewId=${myReviewId}`, { method: 'DELETE', headers: auth2 });
  check('cannot delete another user review', deleteOthers.status === 403);
  const secondReviewId = created2.json.reviews.find((r) => r.isMine).id;
  const adminDelete = await req(`/api/movies/velvet-city/reviews?reviewId=${secondReviewId}`, { method: 'DELETE', headers: adminAuth });
  check('admin can delete any review', adminDelete.json?.count === 1);
  const deleteOwn = await req(`/api/movies/velvet-city/reviews?reviewId=${myReviewId}`, { method: 'DELETE', headers: auth });
  check('delete own review', deleteOwn.json?.count === 0 && deleteOwn.json?.average === null);
  const badRating = await req('/api/movies/velvet-city/reviews', { method: 'POST', headers: auth, body: JSON.stringify({ rating: 9, text: 'Bad rating' }) });
  check('review rating validated 1-5', badRating.status === 400);

  // Translation: offline logic + endpoint (no live-provider dependence)
  check('detect language by script (ta/te/hi/en)',
    detectLanguage('இந்த படம் அருமை') === 'ta' && detectLanguage('ఈ సినిమా బాగుంది') === 'te' &&
    detectLanguage('यह फिल्म अच्छी है') === 'hi' && detectLanguage('A great film') === 'en');
  const chunks = chunkText('Sentence one is here. '.repeat(120), 450);
  check('long text chunked within provider limit', chunks.length > 1 && chunks.every((c) => c.length <= 452));
  const tamilReview = await req('/api/movies/velvet-city/reviews', { method: 'POST', headers: auth, body: JSON.stringify({ rating: 5, text: 'இந்த படம் மிகவும் அருமையாக இருந்தது, இசை சூப்பர்!', captions: ['Must watch'] }) });
  const tamilId = tamilReview.json.reviews[0].id;
  const sameLang = await req('/api/translate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ movieId: 'velvet-city', reviewId: tamilId, target: 'ta' }) });
  check('translate to same language returns original (no provider call)',
    sameLang.status === 200 && sameLang.json?.source === 'ta' && sameLang.json?.text.includes('அருமையாக'));
  const sameLangCached = await req('/api/translate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ movieId: 'velvet-city', reviewId: tamilId, target: 'ta' }) });
  check('translation cached per review+language', sameLangCached.json?.cached === true);
  const toEnglish = await req('/api/translate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ movieId: 'velvet-city', reviewId: tamilId, target: 'en' }) });
  check('translate ta->en: real translation or clean provider error (never faked)',
    (toEnglish.status === 200 && Boolean(toEnglish.json?.text)) ||
    (toEnglish.status === 502 && /unavailable/i.test(toEnglish.json?.error || '')));
  const badLang = await req('/api/translate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ movieId: 'velvet-city', reviewId: tamilId, target: 'fr' }) });
  check('unsupported translation language rejected', badLang.status === 400);

  // Profiles + follows
  const reviewerId = signup.json.user.id;
  const secondId = signup2.json.user.id;
  const peopleAnon = await req('/api/people');
  check('people API: lists profiles, no emails/hashes/googleIds',
    peopleAnon.status === 200 && peopleAnon.json.count >= 3 &&
    peopleAnon.json.people.some((x) => x.id === reviewerId && x.name === 'Test Reviewer') &&
    !JSON.stringify(peopleAnon.json).includes('@example.com') &&
    !JSON.stringify(peopleAnon.json).includes('passwordHash') &&
    !JSON.stringify(peopleAnon.json).includes('googleId'));
  const peopleSearch = await req('/api/people?q=second');
  check('people search by name', peopleSearch.json.count === 1 && peopleSearch.json.people[0].id === secondId);
  const profileAnon = await req(`/api/users/${reviewerId}`);
  check('public profile: counts + reviews, private fields never exposed',
    profileAnon.status === 200 && profileAnon.json.profile.name === 'Test Reviewer' &&
    profileAnon.json.profile.reviewsCount === 1 && profileAnon.json.reviews[0].movieTitle === 'Velvet City' &&
    profileAnon.json.profile.watchlistCount === 1 && profileAnon.json.profile.ratingsCount === 1 &&
    profileAnon.json.profile.followersCount === 0 &&
    !JSON.stringify(profileAnon.json).includes('@example.com') &&
    !JSON.stringify(profileAnon.json).includes('passwordHash') &&
    !JSON.stringify(profileAnon.json).includes('googleId'));
  const profileMissing = await req('/api/users/user-does-not-exist');
  check('unknown profile 404s', profileMissing.status === 404);
  const followAnon = await req(`/api/users/${reviewerId}/follow`, { method: 'POST', headers: { 'Content-Type': 'application/json' } });
  check('follow requires sign-in', followAnon.status === 401);
  const followSelf = await req(`/api/users/${reviewerId}/follow`, { method: 'POST', headers: auth });
  check('cannot follow yourself', followSelf.status === 400);
  const followed = await req(`/api/users/${reviewerId}/follow`, { method: 'POST', headers: auth2 });
  check('follow: isFollowing + follower count updates',
    followed.status === 200 && followed.json.profile.isFollowing === true &&
    followed.json.profile.followersCount === 1);
  const followedAgain = await req(`/api/users/${reviewerId}/follow`, { method: 'POST', headers: auth2 });
  check('follow is idempotent (no duplicate)', followedAgain.json.profile.followersCount === 1);
  const profileAfterFollow = await req(`/api/users/${reviewerId}`, { headers: { Cookie: cookie2 } });
  check('profile followers list + viewer isFollowing',
    profileAfterFollow.json.followers.length === 1 &&
    profileAfterFollow.json.followers[0].id === secondId &&
    profileAfterFollow.json.profile.isFollowing === true);
  const secondProfile = await req(`/api/users/${secondId}`);
  check('following list on follower profile',
    secondProfile.json.following.length === 1 && secondProfile.json.following[0].id === reviewerId &&
    secondProfile.json.profile.followingCount === 1);
  const profilePage = await req(`/profile/${reviewerId}`, { headers: { Cookie: cookie2 } });
  check('profile page renders header, counts, reviews, no email',
    profilePage.status === 200 && profilePage.text.includes('Test Reviewer') &&
    profilePage.text.includes('Followers') && profilePage.text.includes('Velvet City') &&
    !profilePage.text.includes('reviewer@example.com'));
  const peoplePage = await req('/people');
  check('people page renders directory + search',
    peoplePage.status === 200 && peoplePage.text.includes('People') &&
    peoplePage.text.includes('Search people by name') && peoplePage.text.includes('Test Reviewer'));
  const unfollowed = await req(`/api/users/${reviewerId}/follow`, { method: 'DELETE', headers: auth2 });
  check('unfollow: count back to 0', unfollowed.json.profile.isFollowing === false && unfollowed.json.profile.followersCount === 0);
  const reviewsWithAuthor = await req('/api/movies/velvet-city/reviews');
  check('review authorId links to profile, still no email',
    reviewsWithAuthor.json.reviews[0].authorId === reviewerId &&
    !JSON.stringify(reviewsWithAuthor.json).includes('@example.com'));

  // Profile optimization: editable profile + completeness + pagination
  const patchAnon = await req('/api/users/me', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ bio: 'hi' }) });
  check('edit profile requires sign-in', patchAnon.status === 401);
  const patchOther = await req('/api/users/me', { method: 'PATCH', headers: auth, body: JSON.stringify({ id: secondId, bio: 'hijack' }) });
  check('cannot edit another user profile (403)', patchOther.status === 403);
  const patchBioLong = await req('/api/users/me', { method: 'PATCH', headers: auth, body: JSON.stringify({ bio: 'x'.repeat(281) }) });
  check('bio over 280 chars rejected', patchBioLong.status === 400);
  const patchBadStyle = await req('/api/users/me', { method: 'PATCH', headers: auth, body: JSON.stringify({ avatarStyle: 'neon-hack' }) });
  check('unknown avatar style rejected', patchBadStyle.status === 400);
  const patched = await req('/api/users/me', { method: 'PATCH', headers: auth, body: JSON.stringify({
    name: 'Test Reviewer', bio: '<script>alert(1)</script>Chennai film lover, first-day-first-show!',
    location: 'Chennai', favouriteLanguages: ['Tamil', 'English', 'Klingon'],
    favouriteGenres: ['Drama', 'Thriller'], avatarStyle: 'teal', bannerStyle: 'ocean',
    role: 'admin', email: 'evil@example.com',
  }) });
  check('edit own profile: saved, HTML stripped, chips whitelisted, role/email immutable',
    patched.status === 200 && patched.json.profile.bio.includes('Chennai film lover') &&
    !patched.json.profile.bio.includes('<') && !patched.json.profile.bio.includes('script>') &&
    JSON.stringify(patched.json.profile.favouriteLanguages) === '["Tamil","English"]' &&
    patched.json.profile.avatarStyle === 'teal' && patched.json.profile.bannerStyle === 'ocean' &&
    patched.json.user.role === 'user' && patched.json.user.email === 'reviewer@example.com');
  check('completeness meter: percent + checklist items',
    typeof patched.json.completeness.percent === 'number' && patched.json.completeness.percent >= 70 &&
    patched.json.completeness.items.some((i) => i.key === 'bio' && i.done) &&
    patched.json.completeness.items.some((i) => i.key === 'follow'));
  const richProfile = await req(`/api/users/${reviewerId}`);
  check('rich public profile: bio/location/favourites/avg/top-rated/activity, still private-safe',
    richProfile.json.profile.bio.includes('Chennai film lover') &&
    richProfile.json.profile.location === 'Chennai' &&
    richProfile.json.profile.avgRatingGiven >= 1 &&
    richProfile.json.ratings.length >= 1 && richProfile.json.topRated.length >= 1 &&
    Array.isArray(richProfile.json.activity) &&
    richProfile.json.completeness === null &&
    !JSON.stringify(richProfile.json).includes('@example.com') &&
    !JSON.stringify(richProfile.json).includes('passwordHash') &&
    !JSON.stringify(richProfile.json).includes('googleId'));
  check('anonymous profile response is briefly cacheable',
    /public/.test(richProfile.headers.get('cache-control') || ''));
  const richProfileSelf = await req(`/api/users/${reviewerId}`, { headers: { Cookie: cookie } });
  check('own profile: completeness + suggestions, private cache',
    richProfileSelf.json.completeness.percent >= 70 &&
    Array.isArray(richProfileSelf.json.suggestions) &&
    !richProfileSelf.json.suggestions.some((x) => x.id === reviewerId) &&
    /private/.test(richProfileSelf.headers.get('cache-control') || ''));
  const paged = await req(`/api/users/${reviewerId}?limit=1&offset=0`);
  check('profile pagination: limit honoured + totals/hasMore metadata',
    paged.json.reviews.length <= 1 && paged.json.pagination.limit === 1 &&
    paged.json.pagination.reviews.total >= 1 &&
    typeof paged.json.pagination.followers.hasMore === 'boolean');
  const peopleCards = await req('/api/people?q=chennai');
  check('people search matches location; cards trimmed with bio + favourite languages',
    peopleCards.json.people.some((x) => x.id === reviewerId &&
      x.bio.includes('Chennai film lover') && x.favouriteLanguages.includes('Tamil') &&
      !('watchlistCount' in x) && !('email' in x)));
  await req(`/api/users/${secondId}/follow`, { method: 'POST', headers: auth });
  const peopleSignedIn = await req('/api/people', { headers: { Cookie: cookie } });
  check('suggestions exclude self and already-following',
    Array.isArray(peopleSignedIn.json.suggestions) &&
    !peopleSignedIn.json.suggestions.some((x) => x.id === reviewerId || x.id === secondId));
  await req(`/api/users/${secondId}/follow`, { method: 'DELETE', headers: auth });
  const richPage = await req(`/profile/${reviewerId}`, { headers: { Cookie: cookie } });
  check('profile page: hero bio/favourites/tabs/completeness/edit + OG/canonical metadata',
    richPage.status === 200 && richPage.text.includes('Chennai film lover') &&
    richPage.text.includes('Profile ') && richPage.text.includes('% complete') &&
    richPage.text.includes('Edit profile') && richPage.text.includes('Top-rated by') &&
    richPage.text.includes('Share profile') &&
    richPage.text.includes('property="og:title"') &&
    richPage.text.includes('rel="canonical"') &&
    !richPage.text.includes('reviewer@example.com'));

  // Separate lists by language
  const languagesPage = await req('/languages');
  const poolMovies = moviesApi.json.movies.filter((m) => m.status !== 'upcoming' || m.slate2027);
  const tamilCount = poolMovies.filter((m) => m.language === 'Tamil').length;
  check('languages page: separate Tamil/Telugu/Hindi/Malayalam/English sections with counts',
    languagesPage.status === 200 && languagesPage.text.includes('Films by language') &&
    ['Tamil', 'Telugu', 'Hindi', 'Malayalam', 'English'].every((l) => languagesPage.text.includes(`id="language-${l.toLowerCase()}"`)) &&
    languagesPage.text.includes(`${tamilCount} film`) &&
    languagesPage.text.includes('/library?language=Tamil') &&
    !languagesPage.text.includes('youtube.com/results'));
  check('home + nav link to Languages and People',
    home.text.includes('/languages') && home.text.includes('Films by language') &&
    home.text.includes('/people'));
  const libraryMalayalam = await req('/library?language=Malayalam');
  check('library language filter (View-all target) narrows correctly',
    libraryMalayalam.status === 200 && libraryMalayalam.text.includes('The Quiet Kitchen') &&
    !libraryMalayalam.text.includes('Velvet City') &&
    libraryMalayalam.text.includes('value="Malayalam"'));
  const libraryTamil = await req('/library?language=Tamil');
  check('library Tamil filter count matches languages-page count',
    libraryTamil.text.includes(`${tamilCount} film`));

  // Logout end-to-end: token invalidated server-side, cookie cleared
  const logoutLogin = await req('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'second@example.com', password: 'second-password' }) });
  const logoutCookie = (logoutLogin.headers.get('set-cookie') || '').split(';')[0];
  const meBeforeLogout = await req('/api/auth/me', { headers: { Cookie: logoutCookie } });
  check('me ok before logout', meBeforeLogout.status === 200 && meBeforeLogout.json.user.id === secondId);
  const logout = await req('/api/auth/logout', { method: 'POST', headers: { Cookie: logoutCookie } });
  const clearedCookie = logout.headers.get('set-cookie') || '';
  check('logout clears session cookie (empty value, Max-Age=0, Path=/)',
    logout.status === 200 && clearedCookie.startsWith('mdw_session=;') &&
    /max-age=0/i.test(clearedCookie) && clearedCookie.includes('Path=/') &&
    /httponly/i.test(clearedCookie));
  const meAfterLogout = await req('/api/auth/me', { headers: { Cookie: logoutCookie } });
  check('me 401 after logout; old token rejected (no resurrection)',
    meAfterLogout.status === 401 && meAfterLogout.json.user === null);
  const watchlistAfterLogout = await req('/watchlist', { headers: { Cookie: logoutCookie } });
  check('protected My List behaves signed-out after logout',
    watchlistAfterLogout.text.includes('Sign in to see your watchlist'));
  const headerLogin = await req('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'second@example.com', password: 'second-password' }) });
  const headerToken = (headerLogin.headers.get('set-cookie') || '').split(';')[0].split('=')[1];
  await req('/api/auth/logout', { method: 'POST', headers: { 'x-session-token': headerToken } });
  const meHeaderAfter = await req('/api/auth/me', { headers: { 'x-session-token': headerToken } });
  check('logout also invalidates x-session-token sessions', meHeaderAfter.status === 401);
  const adminLogout = await req('/api/auth/logout', { method: 'POST', headers: { Cookie: adminCookie } });
  const adminMeAfter = await req('/api/auth/me', { headers: { Cookie: adminCookie } });
  const adminPageAfterLogout = await req('/admin', { headers: { Cookie: adminCookie } });
  check('admin logout: me 401 and admin page blocked with old cookie',
    adminLogout.status === 200 && adminMeAfter.status === 401 &&
    !adminPageAfterLogout.text.includes('Verify news'));


  // Jobs + live updates
  const jobNoAuth = await req('/api/jobs/refresh-news', { method: 'POST' });
  check('job rejects missing secret', jobNoAuth.status === 401);
  const jobNews = await req('/api/jobs/refresh-news', { method: 'POST', headers: { Authorization: `Bearer ${CRON_SECRET}` } });
  check('refresh-news job runs with secret', jobNews.json?.ok === true && jobNews.json?.refreshedAt);
  const jobAvail = await req('/api/jobs/refresh-availability', { method: 'POST', headers: { Authorization: `Bearer ${CRON_SECRET}` } });
  check('refresh-availability job runs with secret', jobAvail.json?.ok === true && jobAvail.json?.movies > 0);
  const updates = await req('/api/updates');
  check('updates endpoint: version + lastUpdated', typeof updates.json?.version === 'number' && Boolean(updates.json?.lastUpdated) && Boolean(updates.json?.newsRefreshedAt));

  const notFound = await req('/movie/does-not-exist');
  check('unknown movie 404s', notFound.status === 404);
} finally {
  try { process.kill(-server.pid, 'SIGTERM'); } catch { server.kill('SIGTERM'); }
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);

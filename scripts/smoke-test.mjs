// Smoke test: boots the production server (run `npm run build` first) and
// exercises pages + APIs end to end in sample mode.
// Usage: node scripts/smoke-test.mjs
import { spawn } from 'child_process';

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

const server = spawn('npx', ['next', 'start', '-p', String(PORT), '-H', '127.0.0.1'], {
  env: { ...process.env, PORT: String(PORT), CRON_SECRET },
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
  const filtered = await req('/library?language=Tamil&genre=Drama');
  check('library filter narrows results', filtered.status === 200 && filtered.text.includes('Monsoon Letters') && !filtered.text.includes('Neon Harbour'));

  const search = await req('/api/search?q=velvet');
  check('search index finds Velvet City', search.json?.results?.[0]?.id === 'velvet-city');
  const searchFilter = await req('/api/search?decade=1960');
  check('search decade filter', searchFilter.json?.results?.every((m) => m.decade === 1960) && searchFilter.json.count >= 1);
  const searchRating = await req('/api/search?minRating=8.8');
  check('search rating filter', searchRating.json?.results?.every((m) => m.rating >= 8.8));

  const movie = await req('/movie/velvet-city');
  check('movie page: cast, trivia+source, news, where-to-watch',
    movie.status === 200 && movie.text.includes('Cast') && movie.text.includes('Trivia') && movie.text.includes('News timeline') && movie.text.includes('In theatres'));
  check('movie page: no fake trailer embed in sample mode', !movie.text.includes('youtube-nocookie.com/embed'));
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

  const upcoming = await req('/upcoming');
  check('upcoming: countdown + remind me', upcoming.status === 200 && upcoming.text.includes('to go') && upcoming.text.includes('Sample data'));

  const where = await req('/where-to-watch');
  check('where-to-watch: India default + stream/rent/buy', where.status === 200 && where.text.includes('India') && where.text.includes('stream'));
  check('where-to-watch: Chennai theatres + live showtime links, no sample showtimes',
    where.text.includes('Chennai theatres') && where.text.includes('PVR VR Chennai') &&
    !where.text.includes('Sample showtimes') &&
    where.text.includes('Check live showtimes on BookMyShow (Chennai)') &&
    where.text.includes('Check live showtimes on District'));

  // Auth + user features
  const badLogin = await req('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'demo@moviediscovery.in', password: 'wrong' }) });
  check('wrong password rejected', badLogin.status === 401);
  const login = await req('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'demo@moviediscovery.in', password: 'demo1234' }) });
  const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
  check('demo login + session cookie', login.status === 200 && cookie.startsWith('mdw_session='));
  const auth = { 'Content-Type': 'application/json', Cookie: cookie };

  const wl = await req('/api/watchlist', { method: 'POST', headers: auth, body: JSON.stringify({ movieId: 'velvet-city' }) });
  check('watchlist add', wl.json?.added === true);
  const rating = await req('/api/ratings', { method: 'POST', headers: auth, body: JSON.stringify({ movieId: 'velvet-city', stars: 5 }) });
  check('rating saved', rating.json?.ratings?.['velvet-city'] === 5);
  const alert = await req('/api/alerts', { method: 'POST', headers: auth, body: JSON.stringify({ movieId: 'velvet-city', type: 'ott' }) });
  check('OTT alert set', alert.json?.added === true);
  const reminder = await req('/api/reminders', { method: 'POST', headers: auth, body: JSON.stringify({ movieId: 'the-ninth-gatekeeper' }) });
  check('release reminder set', reminder.json?.added === true);
  const me = await req('/api/auth/me', { headers: { Cookie: cookie } });
  check('me reflects watchlist/ratings/alerts/reminders',
    me.json?.watchlist?.includes('velvet-city') && me.json?.ratings?.['velvet-city'] === 5 &&
    me.json?.alerts?.length === 1 && me.json?.reminders?.length === 1);
  const watchlistPage = await req('/watchlist', { headers: { Cookie: cookie } });
  check('watchlist page shows saved film', watchlistPage.status === 200 && watchlistPage.text.includes('Velvet City'));

  // Admin
  const adminPage = await req('/admin', { headers: { Cookie: cookie } });
  check('admin page for demo admin', adminPage.status === 200 && adminPage.text.includes('Verify news'));
  const trivia = await req('/api/admin', { method: 'POST', headers: auth, body: JSON.stringify({ action: 'set-trivia', movieId: 'velvet-city', trivia: [{ text: 'Smoke-test trivia with source.', source: 'Smoke Test Source', sourceUrl: 'https://example.com/source' }] }) });
  check('admin trivia edit saved', trivia.json?.ok === true);
  const movieAfter = await req('/movie/velvet-city');
  check('admin trivia reflects on movie page', movieAfter.text.includes('Smoke-test trivia with source.'));
  const unsourced = await req('/api/admin', { method: 'POST', headers: auth, body: JSON.stringify({ action: 'set-trivia', movieId: 'velvet-city', trivia: [{ text: 'No source here.' }] }) });
  check('unsourced trivia rejected', unsourced.status === 400);
  const verify = await req('/api/admin', { method: 'POST', headers: auth, body: JSON.stringify({ action: 'verify-news', newsId: 'feed-the-silent-reel', verified: true }) });
  check('admin news verification saved', verify.json?.ok === true);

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

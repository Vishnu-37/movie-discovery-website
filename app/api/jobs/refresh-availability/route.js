import { NextResponse } from 'next/server';
import { loadState, saveState, store } from '@/lib/store';
import { dataMode, getCatalog } from '@/lib/catalog';
export const dynamic = 'force-dynamic';
// Scheduled job: daily availability refresh (TMDB watch providers / JustWatch
// when a key is configured; labelled sample providers otherwise).
async function handle(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: 'CRON_SECRET is not configured on the server.' }, { status: 503 });
  if (req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }
  await loadState();
  const movies = await getCatalog({ force: true });
  store.availabilityRefreshedAt = new Date().toISOString();
  await saveState();
  return NextResponse.json({ ok: true, job: 'refresh-availability', dataMode: dataMode(), movies: movies.length, refreshedAt: store.availabilityRefreshedAt });
}
export const GET = handle;
export const POST = handle;

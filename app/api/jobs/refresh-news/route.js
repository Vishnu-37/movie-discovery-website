import { NextResponse } from 'next/server';
import { loadState, saveState, store } from '@/lib/store';
import { dataMode, getNewsFeed } from '@/lib/catalog';
export const dynamic = 'force-dynamic';
// Scheduled job: refresh official-source news. On Railway, run a cron service
// that POSTs here with Authorization: Bearer $CRON_SECRET (see README).
// Sample mode revalidates the labelled sample feed; live mode is where an
// official-source news integration plugs in — items are never invented.
async function handle(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: 'CRON_SECRET is not configured on the server.' }, { status: 503 });
  if (req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }
  await loadState();
  const news = await getNewsFeed();
  store.newsRefreshedAt = new Date().toISOString();
  await saveState();
  return NextResponse.json({ ok: true, job: 'refresh-news', dataMode: dataMode(), items: news.length, refreshedAt: store.newsRefreshedAt });
}
export const GET = handle;
export const POST = handle;

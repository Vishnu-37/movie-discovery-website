import { NextResponse } from 'next/server';
import { loadState, store } from '@/lib/store';
import { getNewsFeed } from '@/lib/catalog';
export const dynamic = 'force-dynamic';
export async function GET() {
  await loadState();
  const news = await getNewsFeed();
  return NextResponse.json({ version: store.version, lastUpdated: store.lastUpdated, newsRefreshedAt: store.newsRefreshedAt, availabilityRefreshedAt: store.availabilityRefreshedAt, latestNews: news.slice(0, 5) });
}

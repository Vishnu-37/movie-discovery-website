import { NextResponse } from 'next/server';
import { loadState, store } from '@/lib/store';
import { getNewsFeed, catalogUpdatedAt } from '@/lib/catalog';
export const dynamic = 'force-dynamic';
export async function GET() {
  await loadState();
  const news = await getNewsFeed();
  const lastUpdated = [catalogUpdatedAt(), store.lastUpdated].filter(Boolean).sort().pop()
    || new Date().toISOString();
  return NextResponse.json({ version: store.version, lastUpdated, newsRefreshedAt: store.newsRefreshedAt, availabilityRefreshedAt: store.availabilityRefreshedAt, latestNews: news.slice(0, 5) });
}

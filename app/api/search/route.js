import { NextResponse } from 'next/server';
import { getCatalog, dataMode, searchCatalog } from '@/lib/catalog';
export const dynamic = 'force-dynamic';
export async function GET(req) {
  const p = Object.fromEntries(new URL(req.url).searchParams);
  const catalog = await getCatalog();
  // Title + actor-name search (live mode merges TMDB title search with the
  // matched actor's movie credits); filters apply to both.
  const { results, actor, actorMovies } = await searchCatalog(catalog, p);
  return NextResponse.json({
    dataMode: dataMode(),
    count: results.length,
    actor,
    actorCount: actorMovies.length,
    results,
  });
}

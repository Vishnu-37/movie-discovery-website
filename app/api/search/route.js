import { NextResponse } from 'next/server';
import { getCatalog, dataMode, searchTmdb } from '@/lib/catalog';
import { searchMovies } from '@/lib/search';
export const dynamic = 'force-dynamic';
export async function GET(req) {
  const p = Object.fromEntries(new URL(req.url).searchParams);
  let catalog = await getCatalog();
  if (dataMode() === 'tmdb' && p.q) {
    try {
      const found = await searchTmdb(p.q);
      const ids = new Set(catalog.map((m) => m.id));
      catalog = [...catalog, ...found.filter((m) => !ids.has(m.id))];
    } catch {}
  }
  const results = searchMovies(catalog, p);
  return NextResponse.json({ dataMode: dataMode(), count: results.length, results });
}

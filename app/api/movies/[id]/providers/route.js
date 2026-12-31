import { NextResponse } from 'next/server';
import { fetchIndiaProviders } from '@/lib/tmdb';

export const dynamic = 'force-dynamic';

// India watch providers (stream/rent/buy + logos, data via JustWatch
// through TMDB) for card OTT logos. { providers: null } = unknown;
// an IN entry with empty lists = checked, not streaming in India.
export async function GET(_request, { params }) {
  const id = String(params.id || '');
  const tmdbId = id.startsWith('tmdb-') ? id.slice(5) : null;
  if (!tmdbId || !/^\d+$/.test(tmdbId)) {
    return NextResponse.json({ providers: null });
  }
  try {
    const providers = await fetchIndiaProviders(tmdbId);
    return NextResponse.json(
      { providers },
      { headers: { 'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400' } }
    );
  } catch {
    return NextResponse.json({ providers: null });
  }
}

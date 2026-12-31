import { NextResponse } from 'next/server';
import { fetchTrailerVideo } from '@/lib/tmdb';

export const dynamic = 'force-dynamic';

// Best official TMDB YouTube video for a film, or { trailer: null } when
// TMDB lists none (sample titles included). Cards hide the trailer
// button on null — there is no YouTube search fallback.
export async function GET(_request, { params }) {
  const id = String(params.id || '');
  const tmdbId = id.startsWith('tmdb-') ? id.slice(5) : null;
  if (!tmdbId || !/^\d+$/.test(tmdbId)) {
    return NextResponse.json({ trailer: null });
  }
  try {
    const trailer = await fetchTrailerVideo(tmdbId);
    return NextResponse.json(
      { trailer },
      { headers: { 'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400' } }
    );
  } catch {
    return NextResponse.json({ trailer: null });
  }
}

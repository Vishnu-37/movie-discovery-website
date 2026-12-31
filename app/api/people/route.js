import { NextResponse } from 'next/server';
import { loadState, userFromRequest } from '@/lib/store';
import { peoplePayload } from '@/lib/profiles';

export const dynamic = 'force-dynamic';

// GET /api/people?q=&limit=&offset= — trimmed profile cards + suggestions
// for signed-in viewers (public fields only).
export async function GET(req) {
  await loadState();
  const viewer = userFromRequest(req);
  const payload = peoplePayload(viewer, req.nextUrl.searchParams.get('q') || '', {
    limit: req.nextUrl.searchParams.get('limit'),
    offset: req.nextUrl.searchParams.get('offset'),
  });
  return NextResponse.json(payload, {
    headers: viewer
      ? { 'Cache-Control': 'private, no-store', Vary: 'Cookie' }
      : { 'Cache-Control': 'public, max-age=60, s-maxage=60, stale-while-revalidate=300', Vary: 'Cookie' },
  });
}

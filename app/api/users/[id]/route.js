import { NextResponse } from 'next/server';
import { loadState, store, userFromRequest } from '@/lib/store';
import { getCatalog } from '@/lib/catalog';
import { profilePayload } from '@/lib/profiles';

export const dynamic = 'force-dynamic';

// GET /api/users/[id]?limit=&offset= — public profile, paginated lists
// (no email/hash/googleId, ever). Anonymous responses are briefly
// cacheable; signed-in responses (isFollowing/isSelf) are private.
export async function GET(req, { params }) {
  await loadState();
  const user = store.users.find((u) => u.id === params.id);
  if (!user) return NextResponse.json({ error: 'Profile not found.' }, { status: 404 });
  const viewer = userFromRequest(req);
  const catalog = await getCatalog().catch(() => []);
  const byId = new Map(catalog.map((m) => [m.id, m]));
  const payload = profilePayload(user, viewer, byId, {
    limit: req.nextUrl.searchParams.get('limit'),
    offset: req.nextUrl.searchParams.get('offset'),
  });
  return NextResponse.json(payload, {
    headers: viewer
      ? { 'Cache-Control': 'private, no-store', Vary: 'Cookie' }
      : { 'Cache-Control': 'public, max-age=60, s-maxage=60, stale-while-revalidate=300', Vary: 'Cookie' },
  });
}

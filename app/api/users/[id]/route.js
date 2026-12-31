import { NextResponse } from 'next/server';
import { loadState, store, userFromRequest } from '@/lib/store';
import { getCatalog } from '@/lib/catalog';
import { profilePayload } from '@/lib/profiles';

export const dynamic = 'force-dynamic';

// GET /api/users/[id] — public profile (no email/hash/googleId, ever).
export async function GET(req, { params }) {
  await loadState();
  const user = store.users.find((u) => u.id === params.id);
  if (!user) return NextResponse.json({ error: 'Profile not found.' }, { status: 404 });
  const catalog = await getCatalog().catch(() => []);
  const byId = new Map(catalog.map((m) => [m.id, m]));
  return NextResponse.json(profilePayload(user, userFromRequest(req), byId));
}

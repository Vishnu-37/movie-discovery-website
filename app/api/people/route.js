import { NextResponse } from 'next/server';
import { loadState, userFromRequest } from '@/lib/store';
import { peoplePayload } from '@/lib/profiles';

export const dynamic = 'force-dynamic';

// GET /api/people?q=name — discover profiles (public fields only).
export async function GET(req) {
  await loadState();
  const q = req.nextUrl.searchParams.get('q') || '';
  return NextResponse.json(peoplePayload(userFromRequest(req), q));
}

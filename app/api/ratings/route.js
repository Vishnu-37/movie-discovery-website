import { NextResponse } from 'next/server';
import { loadState, saveState, store, userFromRequest } from '@/lib/store';
export const dynamic = 'force-dynamic';
export async function POST(req) {
  await loadState();
  const user = userFromRequest(req);
  if (!user) return NextResponse.json({ error: 'Log in first.' }, { status: 401 });
  const { movieId, stars } = await req.json().catch(() => ({}));
  if (!movieId || !(stars >= 1 && stars <= 5)) return NextResponse.json({ error: 'movieId and stars (1-5) required.' }, { status: 400 });
  (store.ratings[user.id] ||= {})[movieId] = stars;
  ((store.ratingDates ||= {})[user.id] ||= {})[movieId] = new Date().toISOString();
  await saveState();
  return NextResponse.json({ ratings: store.ratings[user.id] });
}

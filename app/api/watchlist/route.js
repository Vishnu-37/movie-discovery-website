import { NextResponse } from 'next/server';
import { loadState, saveState, store, userFromRequest } from '@/lib/store';
export const dynamic = 'force-dynamic';
export async function POST(req) {
  await loadState();
  const user = userFromRequest(req);
  if (!user) return NextResponse.json({ error: 'Log in first.' }, { status: 401 });
  const { movieId } = await req.json().catch(() => ({}));
  if (!movieId) return NextResponse.json({ error: 'movieId required.' }, { status: 400 });
  const list = store.watchlist[user.id] || (store.watchlist[user.id] = []);
  const i = list.indexOf(movieId);
  if (i >= 0) list.splice(i, 1); else list.push(movieId);
  await saveState();
  return NextResponse.json({ watchlist: list, added: i < 0 });
}

import { NextResponse } from 'next/server';
import { loadState, saveState, store, userFromRequest } from '@/lib/store';
export const dynamic = 'force-dynamic';
export async function POST(req) {
  await loadState();
  const user = userFromRequest(req);
  if (!user) return NextResponse.json({ error: 'Log in first.' }, { status: 401 });
  const { movieId, type } = await req.json().catch(() => ({}));
  if (!movieId || !['trailer', 'ott'].includes(type)) return NextResponse.json({ error: 'movieId and type (trailer|ott) required.' }, { status: 400 });
  const list = store.alerts[user.id] || (store.alerts[user.id] = []);
  const i = list.findIndex((a) => a.movieId === movieId && a.type === type);
  if (i >= 0) list.splice(i, 1); else list.push({ movieId, type, createdAt: new Date().toISOString() });
  await saveState();
  return NextResponse.json({ alerts: list, added: i < 0 });
}

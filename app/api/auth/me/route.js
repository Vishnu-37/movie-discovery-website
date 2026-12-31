import { NextResponse } from 'next/server';
import { loadState, store, userFromRequest, publicUser } from '@/lib/store';
export const dynamic = 'force-dynamic';
export async function GET(req) {
  await loadState();
  const user = userFromRequest(req);
  if (!user) return NextResponse.json({ user: null, watchlist: [], ratings: {}, alerts: [], reminders: [] });
  return NextResponse.json({
    user: publicUser(user),
    watchlist: store.watchlist[user.id] || [],
    ratings: store.ratings[user.id] || {},
    alerts: store.alerts[user.id] || [],
    reminders: store.reminders[user.id] || [],
  });
}

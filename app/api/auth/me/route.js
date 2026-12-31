import { NextResponse } from 'next/server';
import { loadState, store, userFromRequest, publicUser } from '@/lib/store';
export const dynamic = 'force-dynamic';
export async function GET(req) {
  await loadState();
  const user = userFromRequest(req);
  if (!user) {
    // 401 (not 200) so clients and tests can tell signed-out apart, while
    // still returning the empty shape the UI expects.
    return NextResponse.json(
      { user: null, watchlist: [], ratings: {}, alerts: [], reminders: [] },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }
  return NextResponse.json({
    user: publicUser(user),
    watchlist: store.watchlist[user.id] || [],
    ratings: store.ratings[user.id] || {},
    alerts: store.alerts[user.id] || [],
    reminders: store.reminders[user.id] || [],
  }, { headers: { 'Cache-Control': 'no-store' } });
}

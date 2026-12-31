import { NextResponse } from 'next/server';
import { loadState, saveState, destroyRequestSessions } from '@/lib/store';
import { SESSION_COOKIE, clearSessionCookieOptions } from '@/lib/session';
export const dynamic = 'force-dynamic';

// Sign out: invalidate the session token(s) server-side (cookie and/or
// x-session-token header) so the old token can never be replayed, and
// clear the cookie with exactly the attributes it was set with.
export async function POST(req) {
  await loadState();
  destroyRequestSessions(req);
  await saveState();
  const res = NextResponse.json({ ok: true, user: null });
  res.cookies.set(SESSION_COOKIE, '', clearSessionCookieOptions(req));
  res.headers.set('Cache-Control', 'no-store');
  return res;
}

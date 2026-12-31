import { NextResponse } from 'next/server';
import { loadState, saveState, authenticate, publicUser } from '@/lib/store';
import { SESSION_COOKIE, sessionCookieOptions } from '@/lib/session';
export const dynamic = 'force-dynamic';
export async function POST(req) {
  await loadState();
  const { email, password } = await req.json().catch(() => ({}));
  const result = authenticate(email || '', password || '');
  if (!result) return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
  await saveState();
  const res = NextResponse.json({ user: publicUser(result.user) });
  res.cookies.set(SESSION_COOKIE, result.token, sessionCookieOptions(req));
  return res;
}

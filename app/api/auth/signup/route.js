import { NextResponse } from 'next/server';
import { loadState, saveState, createUser, authenticate, publicUser } from '@/lib/store';
import { SESSION_COOKIE, sessionCookieOptions } from '@/lib/session';
export const dynamic = 'force-dynamic';
export async function POST(req) {
  await loadState();
  const { name, email, password } = await req.json().catch(() => ({}));
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
  if (!name?.trim() || !emailOk || !password || password.length < 8) {
    return NextResponse.json(
      { error: 'Please enter your name, a valid email and a password of at least 8 characters.' },
      { status: 400 }
    );
  }
  const { user, error } = createUser(name, email, password);
  if (error) return NextResponse.json({ error }, { status: 409 });
  const session = authenticate(email, password);
  await saveState();
  const res = NextResponse.json({ user: publicUser(user) }, { status: 201 });
  if (session) res.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions(req));
  return res;
}

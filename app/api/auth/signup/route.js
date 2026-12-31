import { NextResponse } from 'next/server';
import { loadState, saveState, createUser, authenticate, publicUser } from '@/lib/store';
export const dynamic = 'force-dynamic';
export async function POST(req) {
  await loadState();
  const { name, email, password } = await req.json().catch(() => ({}));
  if (!name || !email || !password || password.length < 6) {
    return NextResponse.json({ error: 'Name, email and a password of 6+ characters are required.' }, { status: 400 });
  }
  const { user, error } = createUser(name, email, password);
  if (error) return NextResponse.json({ error }, { status: 409 });
  const session = authenticate(email, password);
  await saveState();
  const res = NextResponse.json({ user: publicUser(user) }, { status: 201 });
  if (session) res.cookies.set('mdw_session', session.token, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 30 });
  return res;
}

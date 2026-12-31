import { NextResponse } from 'next/server';
import { loadState, saveState, authenticate, publicUser } from '@/lib/store';
export const dynamic = 'force-dynamic';
export async function POST(req) {
  await loadState();
  const { email, password } = await req.json().catch(() => ({}));
  const result = authenticate(email || '', password || '');
  if (!result) return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
  await saveState();
  const res = NextResponse.json({ user: publicUser(result.user) });
  res.cookies.set('mdw_session', result.token, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 30 });
  return res;
}

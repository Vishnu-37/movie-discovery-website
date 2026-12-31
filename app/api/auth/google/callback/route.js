import { NextResponse } from 'next/server';
import {
  loadState, saveState, googleConfigured,
  findOrCreateGoogleUser, createSession,
} from '@/lib/store';
import { googleRedirectUri, safeNextPath, requestOrigin } from '@/lib/google';
import { SESSION_COOKIE, sessionCookieOptions } from '@/lib/session';

export const dynamic = 'force-dynamic';

function fail(req) {
  const res = NextResponse.redirect(new URL('/login?error=google', requestOrigin(req)));
  res.cookies.set('mdw_google_state', '', { httpOnly: true, path: '/api/auth/google', maxAge: 0 });
  res.cookies.set('mdw_google_next', '', { httpOnly: true, path: '/api/auth/google', maxAge: 0 });
  return res;
}

// GET /api/auth/google/callback?code=...&state=...
export async function GET(req) {
  if (!googleConfigured()) return fail(req);
  const code = req.nextUrl.searchParams.get('code');
  const state = req.nextUrl.searchParams.get('state');
  const cookieHeader = req.headers.get('cookie') || '';
  const cookieValue = (name) =>
    cookieHeader.match(new RegExp(`${name}=([^;]+)`))?.[1] || '';
  const expectedState = decodeURIComponent(cookieValue('mdw_google_state'));
  if (!code || !state || !expectedState || state !== expectedState) return fail(req);
  const next = safeNextPath(decodeURIComponent(cookieValue('mdw_google_next')));

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID.trim(),
        client_secret: process.env.GOOGLE_CLIENT_SECRET.trim(),
        redirect_uri: googleRedirectUri(req),
        grant_type: 'authorization_code',
      }),
    });
    if (!tokenRes.ok) return fail(req);
    const tokens = await tokenRes.json();
    if (!tokens.access_token) return fail(req);

    const infoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (!infoRes.ok) return fail(req);
    const profile = await infoRes.json();
    // Only verified Google emails may create/link an account.
    if (!profile.email || profile.email_verified !== true) return fail(req);

    await loadState();
    const user = findOrCreateGoogleUser({
      email: profile.email,
      name: profile.name,
      googleId: profile.sub,
      picture: profile.picture,
    });
    if (!user) return fail(req);
    const sessionToken = createSession(user);
    await saveState();

    const res = NextResponse.redirect(new URL(next, requestOrigin(req)));
    res.cookies.set(SESSION_COOKIE, sessionToken, sessionCookieOptions(req));
    res.cookies.set('mdw_google_state', '', { httpOnly: true, path: '/api/auth/google', maxAge: 0 });
    res.cookies.set('mdw_google_next', '', { httpOnly: true, path: '/api/auth/google', maxAge: 0 });
    return res;
  } catch {
    return fail(req);
  }
}

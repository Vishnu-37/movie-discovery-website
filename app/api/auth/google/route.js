import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { googleConfigured } from '@/lib/store';
import { googleRedirectUri, safeNextPath } from '@/lib/google';

export const dynamic = 'force-dynamic';

// GET /api/auth/google?next=/watchlist — start the OAuth flow.
export async function GET(req) {
  const origin = new URL(req.url).origin;
  if (!googleConfigured()) {
    return NextResponse.redirect(new URL('/login?error=google', origin));
  }
  const state = crypto.randomBytes(24).toString('base64url');
  const next = safeNextPath(req.nextUrl.searchParams.get('next'));
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID.trim(),
    redirect_uri: googleRedirectUri(req),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  const res = NextResponse.redirect(
    `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
  );
  const cookieOpts = {
    httpOnly: true,
    sameSite: 'lax',
    path: '/api/auth/google',
    maxAge: 10 * 60,
    secure: req.nextUrl.protocol === 'https:' ||
      req.headers.get('x-forwarded-proto') === 'https',
  };
  res.cookies.set('mdw_google_state', state, cookieOpts);
  res.cookies.set('mdw_google_next', next, cookieOpts);
  return res;
}

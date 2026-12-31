// Server-side helpers for "Continue with Google" (OAuth 2.0
// authorization-code flow). Client id/secret come from env only.
// Register this exact redirect URI in Google Cloud Console:
//   <origin>/api/auth/google/callback

export function requestOrigin(req) {
  const proto = req.headers.get('x-forwarded-proto') || req.nextUrl.protocol.replace(':', '');
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || req.nextUrl.host;
  return `${proto}://${host}`;
}

export const googleRedirectUri = (req) => `${requestOrigin(req)}/api/auth/google/callback`;

/** Only same-site relative paths are honoured (no open redirects). */
export function safeNextPath(value, fallback = '/watchlist') {
  const v = String(value || '');
  if (v.startsWith('/') && !v.startsWith('//') && !v.includes('\\')) return v;
  return fallback;
}

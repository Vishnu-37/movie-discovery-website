// Session cookie options, shared by login / signup / Google / logout so
// the cookie set at sign-in and the cookie cleared at sign-out always
// match (name, path, sameSite, secure) — a mismatch is the classic
// "logout doesn't stick" bug.
export const SESSION_COOKIE = 'mdw_session';
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30;

export function isSecureRequest(req) {
  return req.nextUrl?.protocol === 'https:' ||
    req.headers.get('x-forwarded-proto') === 'https';
}

export function sessionCookieOptions(req) {
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE,
    secure: isSecureRequest(req),
  };
}

export function clearSessionCookieOptions(req) {
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
    expires: new Date(0),
    secure: isSecureRequest(req),
  };
}

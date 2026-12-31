import { NextResponse } from 'next/server';
import { loadState, saveState, createPasswordReset } from '@/lib/store';
import { sendPasswordResetEmail } from '@/lib/email';

export const dynamic = 'force-dynamic';

const GENERIC_MESSAGE =
  "If an account exists for that email, we've sent a reset link. It expires in 1 hour — please check your inbox (and spam folder).";

// Basic in-memory rate limit: max 5 requests per 15 minutes per email
// and per IP. (Per-instance; good enough to blunt abuse on one server.)
const WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS = 5;
const g = globalThis;
if (!g.__mdwForgotRate) g.__mdwForgotRate = new Map();

function rateLimited(key) {
  const now = Date.now();
  const hits = (g.__mdwForgotRate.get(key) || []).filter((t) => now - t < WINDOW_MS);
  hits.push(now);
  g.__mdwForgotRate.set(key, hits);
  return hits.length > MAX_REQUESTS;
}

function requestOrigin(req) {
  const proto = req.headers.get('x-forwarded-proto') || req.nextUrl.protocol.replace(':', '');
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || req.nextUrl.host;
  return `${proto}://${host}`;
}

export async function POST(req) {
  await loadState();
  const { email } = await req.json().catch(() => ({}));
  const normalized = String(email || '').trim().toLowerCase();
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';

  // Enumeration-safe: the response is identical whether or not the
  // account exists, whether it is the admin email, and whether the
  // request was rate-limited. The token/link is never in the response.
  const limited = rateLimited(`email:${normalized}`) || rateLimited(`ip:${ip}`);
  if (!limited && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    const issued = createPasswordReset(normalized);
    if (issued) {
      await saveState();
      const resetUrl = `${requestOrigin(req)}/reset-password?token=${encodeURIComponent(issued.token)}`;
      await sendPasswordResetEmail({ to: issued.user.email, name: issued.user.name, resetUrl });
    }
  }
  return NextResponse.json({ ok: true, message: GENERIC_MESSAGE });
}

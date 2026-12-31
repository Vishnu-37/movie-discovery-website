import { NextResponse } from 'next/server';
import { loadState, saveState, store } from '@/lib/store';
export const dynamic = 'force-dynamic';
export async function POST(req) {
  await loadState();
  const match = (req.headers.get('cookie') || '').match(/mdw_session=([^;]+)/);
  if (match) delete store.sessions[match[1]];
  await saveState();
  const res = NextResponse.json({ ok: true });
  res.cookies.set('mdw_session', '', { httpOnly: true, path: '/', maxAge: 0 });
  return res;
}

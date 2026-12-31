import { NextResponse } from 'next/server';
import { loadState, saveState, resetPasswordWithToken } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  await loadState();
  const { token, password } = await req.json().catch(() => ({}));
  if (!password || typeof password !== 'string' || password.length < 8) {
    return NextResponse.json(
      { error: 'Please choose a password of at least 8 characters.' },
      { status: 400 }
    );
  }
  const result = resetPasswordWithToken(String(token || ''), password);
  if (result.error) {
    await saveState(); // persist expiry cleanup
    return NextResponse.json({ error: result.error }, { status: 400 });
  }
  await saveState();
  return NextResponse.json({ ok: true, message: 'Password updated. Please sign in with your new password.' });
}

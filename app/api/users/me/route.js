import { NextResponse } from 'next/server';
import {
  loadState, saveState, userFromRequest, publicUser, publicProfile,
  updateOwnProfile, profileCompleteness,
} from '@/lib/store';

export const dynamic = 'force-dynamic';
const noStore = { 'Cache-Control': 'private, no-store' };

// GET /api/users/me — own editable profile fields + completeness.
export async function GET(req) {
  await loadState();
  const user = userFromRequest(req);
  if (!user) return NextResponse.json({ error: 'Please sign in.' }, { status: 401, headers: noStore });
  return NextResponse.json(
    { user: publicUser(user), profile: publicProfile(user, user), completeness: profileCompleteness(user) },
    { headers: noStore });
}

// PATCH /api/users/me — edit ONLY your own profile (name, bio, location,
// favourite languages/genres, avatar/banner presets). Whitelisted fields,
// validated + sanitised server-side; email/role/password never change here.
export async function PATCH(req) {
  await loadState();
  const user = userFromRequest(req);
  if (!user) {
    return NextResponse.json(
      { error: 'Please sign in to edit your profile.' }, { status: 401, headers: noStore });
  }
  const patch = await req.json().catch(() => null);
  const { error, status } = updateOwnProfile(user, patch);
  if (error) return NextResponse.json({ error }, { status: status || 400, headers: noStore });
  await saveState();
  return NextResponse.json(
    { user: publicUser(user), profile: publicProfile(user, user), completeness: profileCompleteness(user) },
    { headers: noStore });
}

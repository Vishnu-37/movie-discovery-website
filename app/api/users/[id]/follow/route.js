import { NextResponse } from 'next/server';
import {
  loadState, saveState, userFromRequest, followUser, unfollowUser, publicProfile,
} from '@/lib/store';

export const dynamic = 'force-dynamic';

// POST /api/users/[id]/follow — follow a profile (sign-in required,
// cannot follow yourself). DELETE — unfollow. Both return the target
// profile with fresh counts + isFollowing for the viewer.
async function handle(req, params, action) {
  await loadState();
  const viewer = userFromRequest(req);
  if (!viewer) {
    return NextResponse.json(
      { error: 'Please sign in to follow people.' },
      { status: 401 }
    );
  }
  const { followee, error, status } = action(viewer, params.id);
  if (error) return NextResponse.json({ error }, { status: status || 400 });
  await saveState();
  return NextResponse.json({ profile: publicProfile(followee, viewer) });
}

export async function POST(req, { params }) {
  return handle(req, params, followUser);
}

export async function DELETE(req, { params }) {
  return handle(req, params, unfollowUser);
}

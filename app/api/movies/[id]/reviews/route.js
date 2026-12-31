import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { loadState, saveState, store, userFromRequest } from '@/lib/store';

export const dynamic = 'force-dynamic';

// One review per user per movie (editable). Public responses expose the
// author's public profile id (for /profile/[id] links) but never emails,
// password hashes or google ids.
const MAX_TEXT = 100000; // effectively limitless for a review
const MAX_CAPTIONS = 12;
const MAX_CAPTION_LEN = 60;

function publicReview(review, viewer) {
  return {
    id: review.id,
    authorId: review.userId,
    name: review.name,
    rating: review.rating,
    text: review.text,
    captions: review.captions || [],
    createdAt: review.createdAt,
    updatedAt: review.updatedAt,
    isMine: Boolean(viewer && viewer.id === review.userId),
    canDelete: Boolean(viewer && (viewer.id === review.userId || viewer.role === 'admin')),
  };
}

function listPayload(movieId, viewer) {
  const reviews = [...(store.reviews[movieId] || [])]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const count = reviews.length;
  const average = count
    ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / count) * 10) / 10
    : null;
  return {
    reviews: reviews.map((r) => publicReview(r, viewer)),
    count,
    average,
    signedIn: Boolean(viewer),
    isAdmin: viewer?.role === 'admin',
  };
}

function validate(body) {
  const rating = Number(body?.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { error: 'Please choose a star rating from 1 to 5.' };
  }
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  if (!text) return { error: 'Please write your review.' };
  if (text.length > MAX_TEXT) return { error: 'That review is too long to save.' };
  const rawCaptions = Array.isArray(body?.captions) ? body.captions : [];
  const captions = [];
  for (const c of rawCaptions) {
    if (typeof c !== 'string') continue;
    const clean = c.trim().slice(0, MAX_CAPTION_LEN);
    if (clean && !captions.some((x) => x.toLowerCase() === clean.toLowerCase())) captions.push(clean);
    if (captions.length >= MAX_CAPTIONS) break;
  }
  return { rating, text, captions };
}

export async function GET(req, { params }) {
  await loadState();
  return NextResponse.json(listPayload(params.id, userFromRequest(req)));
}

export async function POST(req, { params }) {
  await loadState();
  const user = userFromRequest(req);
  if (!user) return NextResponse.json({ error: 'Please sign in to write a review.' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const { rating, text, captions, error } = validate(body);
  if (error) return NextResponse.json({ error }, { status: 400 });
  const list = store.reviews[params.id] || (store.reviews[params.id] = []);
  if (list.some((r) => r.userId === user.id)) {
    return NextResponse.json(
      { error: 'You already reviewed this film — edit your review instead.' },
      { status: 409 }
    );
  }
  const now = new Date().toISOString();
  list.push({
    id: `review-${crypto.randomUUID()}`,
    userId: user.id,
    name: user.name,
    rating,
    text,
    captions,
    createdAt: now,
    updatedAt: now,
  });
  await saveState();
  return NextResponse.json(listPayload(params.id, user), { status: 201 });
}

export async function PUT(req, { params }) {
  await loadState();
  const user = userFromRequest(req);
  if (!user) return NextResponse.json({ error: 'Please sign in to edit your review.' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const { rating, text, captions, error } = validate(body);
  if (error) return NextResponse.json({ error }, { status: 400 });
  const review = (store.reviews[params.id] || []).find((r) => r.userId === user.id);
  if (!review) return NextResponse.json({ error: 'Your review was not found.' }, { status: 404 });
  review.rating = rating;
  review.text = text;
  review.captions = captions;
  review.name = user.name;
  review.updatedAt = new Date().toISOString();
  delete store.reviewTranslations[review.id]; // stale after an edit
  await saveState();
  return NextResponse.json(listPayload(params.id, user));
}

export async function DELETE(req, { params }) {
  await loadState();
  const user = userFromRequest(req);
  if (!user) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  const reviewId = new URL(req.url).searchParams.get('reviewId');
  const list = store.reviews[params.id] || [];
  const review = list.find((r) => r.id === reviewId);
  if (!review) return NextResponse.json({ error: 'Review not found.' }, { status: 404 });
  if (review.userId !== user.id && user.role !== 'admin') {
    return NextResponse.json({ error: 'You can only delete your own review.' }, { status: 403 });
  }
  store.reviews[params.id] = list.filter((r) => r.id !== reviewId);
  delete store.reviewTranslations[reviewId];
  await saveState();
  return NextResponse.json(listPayload(params.id, user));
}

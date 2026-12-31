import { NextResponse } from 'next/server';
import { loadState, saveState, store, userFromRequest } from '@/lib/store';
export const dynamic = 'force-dynamic';
export async function POST(req) {
  await loadState();
  const user = userFromRequest(req);
  if (!user || user.role !== 'admin') return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  if (body.action === 'set-trivia') {
    const trivia = (body.trivia || []).filter((t) => t.text && t.source && t.sourceUrl);
    if (!body.movieId || trivia.length === 0) {
      return NextResponse.json({ error: 'Trivia needs text, source name and source URL — unsourced trivia is never published.' }, { status: 400 });
    }
    store.triviaOverrides[body.movieId] = trivia.map((t) => ({ ...t, sample: false }));
  } else if (body.action === 'verify-news') {
    if (!body.newsId) return NextResponse.json({ error: 'newsId required.' }, { status: 400 });
    store.newsVerified[body.newsId] = Boolean(body.verified);
  } else if (body.action === 'correct-movie') {
    if (!body.movieId) return NextResponse.json({ error: 'movieId required.' }, { status: 400 });
    const clean = {};
    if (body.correction?.title) clean.title = body.correction.title;
    if (body.correction?.synopsis) clean.synopsis = body.correction.synopsis;
    if (body.correction?.rating != null) clean.rating = Number(body.correction.rating);
    store.corrections[body.movieId] = { ...(store.corrections[body.movieId] || {}), ...clean };
  } else {
    return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
  }
  await saveState();
  return NextResponse.json({ ok: true, version: store.version, lastUpdated: store.lastUpdated });
}

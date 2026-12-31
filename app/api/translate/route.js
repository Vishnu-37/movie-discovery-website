import { NextResponse } from 'next/server';
import { loadState, saveState, store } from '@/lib/store';
import { TRANSLATE_CODES, translateText } from '@/lib/translate';

export const dynamic = 'force-dynamic';

// Review-scoped translation (not an open text proxy): the text always
// comes from a stored review. Results are cached per review + language
// in the store, so repeat views never re-call the provider.
export async function POST(req) {
  await loadState();
  const { movieId, reviewId, target } = await req.json().catch(() => ({}));
  if (!TRANSLATE_CODES.includes(target)) {
    return NextResponse.json({ error: 'Unsupported language.' }, { status: 400 });
  }
  const review = (store.reviews[movieId] || []).find((r) => r.id === reviewId);
  if (!review) return NextResponse.json({ error: 'Review not found.' }, { status: 404 });

  const cached = store.reviewTranslations[reviewId]?.[target];
  if (cached) {
    return NextResponse.json({ text: cached.text, source: cached.source, target, cached: true });
  }
  try {
    const result = await translateText(review.text, target);
    store.reviewTranslations[reviewId] = {
      ...(store.reviewTranslations[reviewId] || {}),
      [target]: { text: result.text, source: result.source, translatedAt: new Date().toISOString() },
    };
    await saveState();
    return NextResponse.json({ ...result, cached: false });
  } catch {
    // Honest failure — never return a fake translation.
    return NextResponse.json(
      { error: 'Translation unavailable right now. Please try again later.' },
      { status: 502 }
    );
  }
}

import { NextResponse } from 'next/server';
import { getCatalog, enrichProviders, enrichRuntimes } from '@/lib/catalog';
import { suggestTonight, scoreForTonight } from '@/lib/tonight';

export const dynamic = 'force-dynamic';

// "What should I watch tonight?" — 3 suggestions from real catalogue
// data. Candidates are enriched with India providers + runtimes
// (server-side, cached) before platform/runtime filtering, so reasons
// and exclusions are based on checked data, never invented.
export async function GET(request) {
  const params = new URL(request.url).searchParams;
  const choices = {
    mood: params.get('mood') || '',
    language: params.get('language') || '',
    runtime: params.get('runtime') || 'any',
    platform: params.get('platform') || '',
  };
  const seed = Number(params.get('seed') || 0) || 0;
  const catalog = await getCatalog();

  // First pass on catalogue fields, then enrich the strongest candidates
  // with providers/runtime and re-score with checked data.
  const prelim = catalog
    .map((m) => scoreForTonight(m, { ...choices, platform: '', runtime: 'any' }))
    .filter(Boolean)
    .sort((a, b) => b.score - a.score)
    .slice(0, 40)
    .map((x) => x.movie);
  const enriched = await enrichRuntimes(await enrichProviders(prelim));
  const { picks, total } = suggestTonight(enriched, choices, seed, 3);

  return NextResponse.json({
    choices,
    total,
    picks: picks.map(({ movie, reasons }) => ({
      movie: {
        id: movie.id, tmdbId: movie.tmdbId, title: movie.title, year: movie.year,
        language: movie.language, genres: movie.genres, rating: movie.rating,
        voteCount: movie.voteCount, runtime: movie.runtime,
        posterUrl: movie.posterUrl, hue: movie.hue, sample: Boolean(movie.sample),
        status: movie.status, releaseDate: movie.releaseDate,
        providers: movie.providers || {}, youtubeKey: movie.youtubeKey || null,
        trailerVideoType: movie.trailerVideoType || null,
      },
      reasons,
    })),
  });
}

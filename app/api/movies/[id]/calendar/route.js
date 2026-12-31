import { getMovie } from '@/lib/catalog';
import { buildReleaseIcs, icsFilename } from '@/lib/ics';

export const dynamic = 'force-dynamic';

// Downloadable .ics release reminder. Only exact release dates produce
// a file; TBA dates get a clear 404 instead of an invented day.
export async function GET(request, { params }) {
  const movie = await getMovie(params.id);
  if (!movie) return new Response('Film not found', { status: 404 });
  const origin = new URL(request.url).origin;
  const ics = buildReleaseIcs(movie, origin);
  if (!ics) {
    return new Response('Release date to be announced — no calendar file yet.', { status: 404 });
  }
  return new Response(ics, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${icsFilename(movie)}"`,
    },
  });
}

// Embedded trailer player data.
//
// Honesty rules:
// - A video id is used only when TMDB's videos endpoint returns one for
//   that film. Ids are never invented or guessed.
// - There are NO YouTube search-link fallbacks: when TMDB lists no video,
//   the trailer button is hidden (cards check lazily via
//   /api/movies/[id]/trailer; the detail page shows a clear
//   "No official trailer listed on TMDB yet" fallback).
// - Sample titles have no real videos, so they never get a trailer button.
//
// Every movie object carries:
//   trailerUrl      — YouTube watch URL for the TMDB video, or null
//   trailerType     — 'official' when a TMDB video is known, else null
//   youtubeKey      — TMDB-returned YouTube video id, or null
//   trailerVideoType— 'Trailer' | 'Teaser' | 'Clip' | ... | null
//   trailer         — legacy { youtubeId, label } kept for embeds

export const youtubeWatchUrl = (key) => `https://www.youtube.com/watch?v=${key}`;
export const youtubeEmbedUrl = (key) =>
  `https://www.youtube-nocookie.com/embed/${key}?autoplay=1&rel=0`;

// Rank TMDB videos: official Trailer > Trailer > official Teaser >
// Teaser > official Clip/Featurette > any other YouTube video.
export function pickBestVideo(videos) {
  const yt = (videos || []).filter((v) => v && v.site === 'YouTube' && v.key);
  if (yt.length === 0) return null;
  const rank = (v) => {
    const typeRank = { Trailer: 0, Teaser: 1, Clip: 2, Featurette: 3 }[v.type] ?? 4;
    return typeRank * 2 + (v.official ? 0 : 1);
  };
  return [...yt].sort((a, b) => rank(a) - rank(b))[0];
}

// Attach trailer fields to a movie object (returns a new object).
// Only a known TMDB video produces a trailer; otherwise all fields are
// null and the UI hides the button.
export function withTrailer(movie) {
  const key = movie.youtubeKey || movie.trailer?.youtubeId || null;
  if (key) {
    const videoType = movie.trailerVideoType || movie.trailer?.videoType || 'Trailer';
    return {
      ...movie,
      youtubeKey: key,
      trailerUrl: youtubeWatchUrl(key),
      trailerType: 'official',
      trailerVideoType: videoType,
      trailer: { youtubeId: key, label: movie.trailer?.label || null, videoType },
    };
  }
  return {
    ...movie,
    youtubeKey: null,
    trailerUrl: null,
    trailerType: null,
    trailerVideoType: null,
    trailer: { youtubeId: null, label: movie.trailer?.label || null, videoType: null },
  };
}

// True when a film belongs to the announced 2027 slate.
export const isSlate2027 = (movie) =>
  Boolean(movie?.slate2027) ||
  movie?.year === 2027 ||
  String(movie?.releaseDate || '').startsWith('2027-');

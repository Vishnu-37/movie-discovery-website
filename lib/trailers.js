// YouTube trailer links for every film.
//
// Honesty rules:
// - A real video id is used only when TMDB returns one for that film
//   (detail page lookup). Ids are never invented or guessed.
// - When TMDB has no YouTube video (or for list items, where we do not
//   make a videos call per film), the link is a YouTube *search* for
//   "<title> <year> official trailer", labelled "Find trailer on
//   YouTube" — it does not claim to be an official video.
//
// Every movie object carries:
//   trailerUrl      — watch URL (official) or search URL (fallback)
//   trailerType     — 'official' | 'search'
//   youtubeKey      — TMDB-returned YouTube video id, or null
//   trailerVideoType— 'Trailer' | 'Teaser' | 'Clip' | ... | null
//   trailer         — legacy { youtubeId, label } kept for embeds

export function youtubeSearchUrl(title, year) {
  const q = [title, year, 'official trailer'].filter(Boolean).join(' ');
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
}

export const youtubeWatchUrl = (key) => `https://www.youtube.com/watch?v=${key}`;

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
// An existing official youtubeId (from TMDB detail) wins; otherwise the
// honest YouTube search fallback is used.
export function withTrailer(movie) {
  const key = movie.youtubeKey || movie.trailer?.youtubeId || null;
  if (key) {
    return {
      ...movie,
      youtubeKey: key,
      trailerUrl: youtubeWatchUrl(key),
      trailerType: 'official',
      trailerVideoType: movie.trailerVideoType || movie.trailer?.videoType || 'Trailer',
      trailer: {
        youtubeId: key,
        label: movie.trailer?.label || null,
        videoType: movie.trailerVideoType || movie.trailer?.videoType || 'Trailer',
      },
    };
  }
  return {
    ...movie,
    youtubeKey: null,
    trailerUrl: youtubeSearchUrl(movie.title, movie.year),
    trailerType: 'search',
    trailerVideoType: null,
    trailer: {
      youtubeId: null,
      label: movie.trailer?.label || null,
      videoType: null,
    },
  };
}

// True when a film belongs to the announced 2027 slate.
export const isSlate2027 = (movie) =>
  Boolean(movie?.slate2027) ||
  movie?.year === 2027 ||
  String(movie?.releaseDate || '').startsWith('2027-');

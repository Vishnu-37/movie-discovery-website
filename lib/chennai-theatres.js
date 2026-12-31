// Chennai theatres + live showtime links.
//
// Theatre names/areas are real, well-known Chennai cinemas. This site does
// not publish showtimes itself: live Chennai showtimes and booking happen
// on BookMyShow / District, linked per movie below. No placeholder times
// are shown anywhere.

export const LIVE_SHOWTIMES_NOTE =
  'Live Chennai showtimes and booking on BookMyShow / District.';

export const CHENNAI_THEATRES = [
  { name: 'PVR VR Chennai', area: 'Anna Nagar' },
  { name: 'SPI Palazzo', area: 'Vadapalani' },
  { name: 'AGS Cinemas', area: 'T. Nagar' },
  { name: 'Rohini Silver Screens', area: 'Koyambedu' },
  { name: 'Luxe Cinemas, Phoenix MarketCity', area: 'Velachery' },
  { name: 'INOX Marina Mall', area: 'OMR' },
  { name: 'Sathyam Cinemas', area: 'Royapettah' },
  { name: 'Escape Cinemas, Express Avenue', area: 'Royapettah' },
];

/** Chennai theatre list attached to every movie (name/area/city only). */
export function chennaiTheatresFor() {
  return CHENNAI_THEATRES.map((theatre) => ({
    name: theatre.name,
    area: theatre.area,
    city: 'Chennai',
  }));
}

/** Return a copy of the movie with the Chennai theatre list attached. */
export function withChennaiTheatres(movie) {
  return { ...movie, cinemas: chennaiTheatresFor() };
}

// Verified exact Chennai pages for the pinned title (found via search
// 2026-12-31). Dateless forms, so they never go stale: BookMyShow
// buytickets without the trailing /YYYYMMDD date segment, District
// canonical movie-in-city path without query params.
const EXACT_SHOWTIME_LINKS = {
  // Irandu Vaanam — TMDB id 1318314
  'tmdb-1318314': {
    bookMyShow:
      'https://in.bookmyshow.com/movies/chennai/irandu-vaanam/buytickets/ET00518849',
    district:
      'https://www.district.in/movies/irandu-vaanam-movie-tickets-in-chennai-MV212263',
  },
};

// Chennai movies listing pages. No title-search URL pattern could be
// verified for either service, and movie-specific event codes must never
// be invented, so other films link to the Chennai listing where the
// title can be picked for live showtimes.
const CHENNAI_LISTINGS = {
  bookMyShow: 'https://in.bookmyshow.com/explore/movies-chennai',
  district: 'https://www.district.in/movies',
};

/**
 * Live showtime links for a movie: exact Chennai pages where verified
 * (Irandu Vaanam), otherwise each service's Chennai movies listing.
 */
export function liveShowtimeLinks(movie) {
  const exact =
    EXACT_SHOWTIME_LINKS[movie?.id] ||
    (movie?.tmdbId ? EXACT_SHOWTIME_LINKS[`tmdb-${movie.tmdbId}`] : null);
  return exact || { ...CHENNAI_LISTINGS };
}

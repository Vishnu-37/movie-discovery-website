// Chennai theatres with SAMPLE showtimes.
//
// Theatre names/areas are real, well-known Chennai cinemas. The showtimes
// are deterministic placeholders only: live listings must come from a
// licensed showtimes provider (see SHOWTIMES_API_KEY in .env.example).
// Every entry is flagged `sample: true` and the UI labels them
// "Sample showtimes" wherever they appear. Booking links are '#' sample
// placeholders — they never pretend to book a real show.

export const SAMPLE_SHOWTIMES_NOTE =
  'Sample showtimes — live Chennai listings appear once a licensed showtimes provider is connected.';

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

// Typical daily showtime patterns; each movie+theatre pair picks one
// deterministically so listings are stable across renders.
const SHOWTIME_SETS = [
  ['10:30 AM', '2:15 PM', '6:45 PM', '10:00 PM'],
  ['11:00 AM', '3:30 PM', '7:15 PM', '10:30 PM'],
  ['9:45 AM', '1:30 PM', '5:45 PM', '9:30 PM'],
  ['10:00 AM', '2:00 PM', '6:00 PM', '9:45 PM'],
  ['11:30 AM', '3:00 PM', '7:00 PM'],
  ['10:15 AM', '1:45 PM', '6:30 PM', '10:15 PM'],
];

function hashString(value) {
  let hash = 0;
  const text = String(value ?? '');
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/**
 * Sample Chennai theatre listings for a movie. Same movie id always yields
 * the same theatres/showtimes; different movies get varied patterns.
 */
export function chennaiShowtimesFor(movieId) {
  const hash = hashString(movieId);
  return CHENNAI_THEATRES.map((theatre, i) => ({
    name: theatre.name,
    area: theatre.area,
    city: 'Chennai',
    shows: SHOWTIME_SETS[(hash + i) % SHOWTIME_SETS.length],
    bookingUrl: '#',
    sample: true,
  }));
}

/** Return a copy of the movie with Chennai sample showtimes attached. */
export function withChennaiShowtimes(movie) {
  return { ...movie, cinemas: chennaiShowtimesFor(movie.id) };
}

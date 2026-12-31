// Shared profile customisation options (safe for client + server imports).
export const FAVOURITE_LANGUAGES = [
  'Tamil', 'Telugu', 'Hindi', 'Malayalam', 'Kannada', 'English',
  'Bengali', 'Marathi', 'Punjabi', 'Japanese', 'Korean',
];
export const FAVOURITE_GENRES = [
  'Action', 'Adventure', 'Animation', 'Comedy', 'Crime', 'Drama',
  'Family', 'Fantasy', 'Horror', 'Mystery', 'Romance', 'Sci-Fi', 'Thriller',
];
// Preset gradient styles (no upload infra). Inline gradients avoid
// Tailwind purge issues with dynamically chosen class names.
export const AVATAR_STYLES = {
  amber: 'linear-gradient(135deg,#f5b942,#b45309)',
  rose: 'linear-gradient(135deg,#fb7185,#9f1239)',
  violet: 'linear-gradient(135deg,#a78bfa,#5b21b6)',
  teal: 'linear-gradient(135deg,#2dd4bf,#0f766e)',
  sky: 'linear-gradient(135deg,#38bdf8,#1d4ed8)',
  lime: 'linear-gradient(135deg,#a3e635,#3f6212)',
};
export const BANNER_STYLES = {
  cinema: 'linear-gradient(120deg,#1c1917,#92400e 55%,#f5b942)',
  midnight: 'linear-gradient(120deg,#020617,#312e81 55%,#7c3aed)',
  ocean: 'linear-gradient(120deg,#082f49,#0369a1 55%,#22d3ee)',
  forest: 'linear-gradient(120deg,#052e16,#166534 55%,#84cc16)',
  sunset: 'linear-gradient(120deg,#450a0a,#be123c 55%,#fb923c)',
  noir: 'linear-gradient(120deg,#000,#27272a 60%,#71717a)',
};
export const BIO_MAX = 280;
export const LOCATION_MAX = 60;
export const NAME_MAX = 60;

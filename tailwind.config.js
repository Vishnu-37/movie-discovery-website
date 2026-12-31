/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./app/**/*.{js,jsx}', './components/**/*.{js,jsx}'],
  theme: {
    extend: {
      // Deep purple + gold + cream (Vishnu's theme). Token names kept so
      // existing classes (bg-ink, bg-panel, text-amber, …) re-theme.
      colors: {
        ink: '#24122E', panel: '#321A3E', panel2: '#3E2250', line: '#4A2C5A',
        cream: '#FFF6E5', muted: '#D8C7DE', amber: { DEFAULT: '#FFC857', soft: '#FFD98A' },
      },
      fontFamily: {
        display: ['var(--font-limelight)', 'Limelight', 'serif'],
        body: ['var(--font-karla)', 'Karla', 'sans-serif'],
        sans: ['var(--font-karla)', 'Karla', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

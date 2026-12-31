/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./app/**/*.{js,jsx}', './components/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#0b0b10', panel: '#15151d', panel2: '#1d1d28', line: '#2a2a38',
        cream: '#f5efe4', muted: '#a7a3b8', amber: { DEFAULT: '#f0a832', soft: '#ffc65c' },
      },
      fontFamily: { display: ['Georgia', 'serif'], body: ['system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};

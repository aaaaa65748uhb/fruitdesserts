/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        void: '#07030f',
        night: '#120822',
        plum: '#1d0c38',
        electric: '#b026ff',
        violet: '#7c3aed',
        cyan: '#00e5ff',
        lime: '#a3ff12',
        hot: '#ff2bd6',
        sun: '#ffb800',
      },
      fontFamily: {
        display: ['"Secular One"', 'Rubik', 'system-ui', 'sans-serif'],
        body: ['Rubik', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        neon: '0 0 24px rgba(176,38,255,.55), 0 0 2px rgba(255,255,255,.4) inset',
        cyan: '0 0 24px rgba(0,229,255,.45)',
        lime: '0 0 24px rgba(163,255,18,.45)',
      },
    },
  },
  plugins: [],
};

/** @type {import('tailwindcss').Config} */

export default {
  content: [
    './index.html',
    './src/**/*.{js,jsx,ts,tsx}',
  ],

  theme: {
    extend: {
      colors: {
        // DARK THEME
        // "ink" is the TEXT / LINE colour scale. It is light on purpose, because the
        // whole app now sits on a black background (text-ink-900 = near-white text,
        // border-ink-900/10 = faint white line, bg-ink-900/5 = faint white tint).
        ink: {
          950: '#FFFFFF',
          900: '#F4F4F4',
          800: '#CFCFCF',
          700: '#9A9A9A',
        },

        // Page background (black)
        paper: '#0A0A0A',

        // ORANGE accent
        signal: {
          DEFAULT: '#FF7A1A',
          dark: '#FF9A45', // brighter orange for small text on black
        },

        // Success only (hired / open / approved)
        sage: {
          DEFAULT: '#34B27B',
          light: '#10261C',
        },

        // Errors / rejected only
        rust: {
          DEFAULT: '#F2555A',
          dark: '#D9383D',
          light: '#2B1416',
        },
      },

      fontFamily: {
        display: ['Sora', 'sans-serif'],
        body: ['Inter', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },

      boxShadow: {
        soft: '0 10px 40px rgba(0, 0, 0, 0.55)',
      },
    },
  },

  plugins: [],
};
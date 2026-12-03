/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f5eeff',
          100: '#e4d4ff',
          200: '#d8c2ff',
          500: '#9c6bff',
          600: '#7c3aed',
          700: '#5b21b6',
        },
        forest: {
          700: '#35304a',
          800: '#1e1b2e',
          900: '#141220',
        },
        parchment: {
          50: '#ffffff',
          100: '#f7f4ff',
          200: '#ece5ff',
          300: '#1e1b2e',
        },
        wood: {
          500: '#fff1a8',
          600: '#f4a8f8',
          700: '#9ce7ff',
        },
      },
    },
  },
  plugins: [],
}

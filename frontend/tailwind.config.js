/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f3f7f0',
          100: '#e2ecd9',
          200: '#c5dab4',
          500: '#4c7a56',
          600: '#355e40',
          700: '#274730',
        },
        forest: {
          700: '#34543e',
          800: '#2b4634',
          900: '#213728',
        },
        parchment: {
          50: '#fcfaf2',
          100: '#f7f3e6',
          200: '#efe9d6',
          300: '#e3dbc3',
        },
        wood: {
          500: '#a9794c',
          600: '#8d6138',
          700: '#724d2b',
        },
        terracotta: {
          100: '#f5dfd6',
          200: '#eabfb0',
          500: '#b85a3a',
          600: '#9e472a',
        },
        sage: {
          100: '#e9efe0',
          200: '#d7e0c8',
          300: '#c3d0ae',
        },
        ochre: {
          100: '#f8edd2',
          200: '#f2dfb3',
          500: '#d49a45',
        },
      },
    },
  },
  plugins: [],
}

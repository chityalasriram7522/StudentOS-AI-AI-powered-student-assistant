/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#ecfdf5',
          100: '#d1fae5',
          200: '#a7f3d0',
          500: '#10b981',
          600: '#059669',
          700: '#047857',
        },
        forest: {
          700: '#1e4d40',
          800: '#122c26',
          900: '#0b1e1a',
        },
        parchment: {
          50: '#ffffff',
          100: '#eff8ff',
          200: '#dff2fe',
          300: '#122c26',
        },
        wood: {
          500: '#bae6fd',
          600: '#38bdf8',
          700: '#0284c7',
        },
      },
    },
  },
  plugins: [],
}

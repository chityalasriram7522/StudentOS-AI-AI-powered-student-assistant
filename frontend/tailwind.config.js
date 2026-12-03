/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f5eeff',
          100: '#ead9ff',
          200: '#dfb3ff',
          500: '#9f67f5',
          600: '#7c3aed',
          700: '#5b21b6',
        },
        forest: {
          700: '#2a2838',
          800: '#161521',
          900: '#0f0e17',
        },
        parchment: {
          50: '#ffffff',
          100: '#f7f4fc',
          200: '#f3effa',
          300: '#e4dbf4',
        },
        wood: {
          500: '#f3d266',
          600: '#e0b844',
          700: '#b68e23',
        },
      },
    },
  },
  plugins: [],
}

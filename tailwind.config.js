/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Bricolage Grotesque"', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: { 50: '#eef4ff', 100: '#dbe7ff', 400: '#5b8cff', 500: '#1a6bff', 600: '#1255cc', 700: '#0f46a8' },
      },
    },
  },
  plugins: [],
};

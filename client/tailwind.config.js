/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // YABATECH green
        brand: {
          50: '#effaf3',
          100: '#d7f3e1',
          200: '#b1e6c6',
          300: '#7ed3a4',
          400: '#47b97e',
          500: '#239f61',
          600: '#15804d',
          700: '#126640',
          800: '#115135',
          900: '#0e4430',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        // Headlines on the landing page
        display: ['"Bricolage Grotesque"', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

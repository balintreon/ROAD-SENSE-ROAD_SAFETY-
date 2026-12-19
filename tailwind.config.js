/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: { DEFAULT: '#F5EBDD', 50: '#FBF7F1', 100: '#F8F1E7', 200: '#F5EBDD', 300: '#EBDCC6' },
        burgundy: { DEFAULT: '#641F35', 50: '#F6E9ED', 100: '#EBCFD8', 300: '#B5637C', 500: '#7A2A43', 600: '#641F35', 700: '#511829', 800: '#3D121F', 900: '#2A0C15' },
        gold: { DEFAULT: '#A77B53', 100: '#F0E4D6', 300: '#C9A27E', 500: '#A77B53', 700: '#7C5A3B' },
        sand: { DEFAULT: '#D8C6AD', 100: '#EDE3D5', 300: '#D8C6AD', 500: '#BFA683' },
        charcoal: { DEFAULT: '#292321', 400: '#6B605B', 500: '#4A403C', 700: '#292321' },
      },
      fontFamily: {
        display: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(41,35,33,0.04), 0 4px 16px -4px rgba(100,31,53,0.08)',
        lift: '0 10px 30px -10px rgba(100,31,53,0.25)',
      },
      keyframes: {
        pulseRing: { '0%': { transform: 'scale(0.8)', opacity: '0.7' }, '100%': { transform: 'scale(2.2)', opacity: '0' } },
        fadeUp: { '0%': { opacity: '0', transform: 'translateY(8px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
      },
      animation: { pulseRing: 'pulseRing 1.6s ease-out infinite', fadeUp: 'fadeUp .45s ease-out both' },
    },
  },
  plugins: [],
};

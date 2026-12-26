export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: { ink: '#0b0e0c', moss: '#151c18', fern: '#1f2a24', bone: '#e9e7df', pine: '#5fae74', sun: '#f2b705' },
      fontFamily: { display: ['"Big Shoulders Display"', 'Impact', 'sans-serif'], sans: ['"Hanken Grotesk"', 'system-ui', 'sans-serif'] }
    }
  },
  plugins: []
}

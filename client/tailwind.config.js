export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: { 50: '#effaf8', 100: '#d5f2ec', 200: '#ade5da', 300: '#75d1c2', 400: '#3db3a1', 500: '#14917f', 600: '#0f766e', 700: '#0b5e58', 900: '#083d3a' },
        coral: { 400: '#fb8a5c', 500: '#f26b3a', 600: '#dc5424' },
        sun: { 300: '#fcd34d', 400: '#fbbf24' },
      },
      fontFamily: { sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'] },
      backgroundImage: { 'brand-bright': 'linear-gradient(90deg, #0d9488, #0fb5a4, #06b6d4, #10b981)' },
    },
  },
  plugins: [],
};

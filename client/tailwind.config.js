export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: { 50: '#effaf8', 100: '#d5f2ec', 500: '#14917f', 600: '#0f766e', 700: '#0b5e58', 900: '#083d3a' },
        coral: { 400: '#fb8a5c', 500: '#f26b3a', 600: '#dc5424' },
      },
      fontFamily: { sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'] },
    },
  },
  plugins: [],
};

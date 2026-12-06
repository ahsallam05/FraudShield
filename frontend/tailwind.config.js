/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Deep petrol blue: distinct from the green / amber / red risk bands.
        brand: {
          50: '#f1f8fb', 100: '#ddeef5', 200: '#bcdde9', 300: '#8ac1d6',
          400: '#529fbd', 500: '#2f82a3', 600: '#216a8b', 700: '#1d5671',
          800: '#1c475d', 900: '#1a3c4e', 950: '#102533',
        },
        risk: {
          low: '#15803d',
          lowbg: '#dcfce7',
          medium: '#92400e',
          mediumbg: '#fde68a',
          high: '#b91c1c',
          highbg: '#fee2e2',
        },
      },
      fontFamily: {
        sans: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

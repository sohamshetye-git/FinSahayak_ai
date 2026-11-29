/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          900: '#071426',
          800: '#0B1F3A',
          700: '#12345A',
        },
        brand: {
          blue: '#2463EB',
          gold: '#D69B28',
          darkgold: '#B77912',
        },
        fin: {
          surface: '#FFFFFF',
          bg: '#F4F7FB',
          text: '#263449',
          muted: '#66758A',
          success: '#16805D',
          warning: '#D97706',
          error: '#C63D3D',
        }
      }
    },
  },
  plugins: [],
}

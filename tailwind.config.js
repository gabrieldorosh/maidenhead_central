/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx}",
    "./pages/**/*.{js,ts,jsx,tsx}",
    "./components/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'primary': '#0047ab',
        'primary-deep': '#00367f',
        'primary-25': '#0047ab40',
        'ink': '#0d1b3a',
        'band': '#f3f7fd',
        'line': '#e3e8f1',
        'field': '#7f8ba3', // edges of boxes you type in: 3:1 on white
        'gold': '#f2b33d',
        'secondary': {
          100: '#e8decf',
          200: '#7f776a',
        },
      },
    },
  },
  plugins: [],
}


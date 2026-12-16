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
        'primary': '#1f5a66',
        'primary-25': '#1f5a6640',
        'secondary': {
          100: '#e8decf',
          200: '#7f776a',
        },
      },
    },
  },
  plugins: [],
}


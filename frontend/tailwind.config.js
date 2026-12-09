/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Cormorant Garamond"', "Georgia", "serif"],
        sans: ['"Plus Jakarta Sans"', "Inter", "system-ui", "sans-serif"],
      },
      colors: {
        champagne: "#E9D3AE",
        ivory: "#F3EEE6",
        gold: "#C99B58",
        bronze: "#9B713E",
        graphite: "#181A1D",
        charcoal: "#25272B",
      },
    },
  },
  plugins: [],
};

import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#FF4747",
          dark: "#E53E3E",
        },
        ink: {
          DEFAULT: "#151321",
          muted: "#6B6B7A",
        },
        hairline: "#E4E7EF",
        canvas: "#F6F7FB",
      },
    },
  },
  plugins: [],
};
export default config;

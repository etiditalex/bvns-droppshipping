import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#E10600",
          dark: "#B80E0E",
        },
        forest: {
          DEFAULT: "#0E7A3B",
          dark: "#0A5C2C",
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

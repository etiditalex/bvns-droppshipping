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
        mint: {
          DEFAULT: "#E8F6EC",
          type: "#9FCBAB",
        },
        ink: {
          DEFAULT: "#111827",
          muted: "#6B7280",
        },
        hairline: "#EEEEEE",
        canvas: "#FFFFFF",
      },
    },
  },
  plugins: [],
};
export default config;

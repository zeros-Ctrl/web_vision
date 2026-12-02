import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/features/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "Inter",
          "-apple-system",
          "BlinkMacSystemFont",
          "PingFang SC",
          "Microsoft YaHei",
          "Segoe UI",
          "sans-serif",
        ],
      },
      colors: {
        glass: {
          light: "rgba(255, 255, 255, 0.18)",
          medium: "rgba(15, 23, 42, 0.22)",
          deep: "rgba(15, 23, 42, 0.28)",
          border: "rgba(255, 255, 255, 0.26)",
        },
      },
      boxShadow: {
        glass: "0 8px 32px 0 rgba(15, 23, 42, 0.18)",
      },
    },
  },
  plugins: [],
};

export default config;

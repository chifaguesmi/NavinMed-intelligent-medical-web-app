import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        navin: {
          primary: "#1B3A6B",
          secondary: "#162f58",
          accent: "#3B82F6",
          muted: "#bfdbfe",
          dark: "#0f2444",
          light: "#EEF4FB",
        },
      },
      boxShadow: {
        navin: "0 4px 6px -1px rgba(15, 36, 68, 0.1), 0 2px 4px -1px rgba(15, 36, 68, 0.06)",
        "navin-lg":
          "0 10px 15px -3px rgba(15, 36, 68, 0.1), 0 4px 6px -2px rgba(15, 36, 68, 0.05)",
      },
      borderRadius: {
        "4xl": "2rem",
      },
      spacing: {
        "18": "4.5rem",
        "88": "22rem",
      },
    },
  },
  plugins: [],
};

export default config;
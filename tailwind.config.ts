import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["'Plus Jakarta Sans'", "system-ui", "-apple-system", "sans-serif"],
        mono: ["'JetBrains Mono'", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        hq: {
          obsidian: "#051B18",
          pine: "#09322C",
          teal: "#2C7865",
          emerald: "#52D1A6",
          mint: "#E7F4EF",
          saffron: "#D96B27",
          canvas: "#F5F7F6",
          line: "#DEE6E2",
        },
      },
    },
  },
  plugins: [],
};

export default config;

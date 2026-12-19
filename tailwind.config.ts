import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "Cambria", "serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        // Kâğıt zemin ve yüzeyler
        paper: "#F4F1E9",
        surface: "#FBFAF5",
        // Tek vurgu: mürekkep mavisi
        ink: {
          DEFAULT: "#1D3C78",
          hover: "#152B57",
        },
        // Agent renkleri — yalnızca küçük etiketlerde
        grader: "#1D3C78",
        analyzer: "#A66A1E",
        coach: "#2E6E4E",
        // Koyu terminal (Canlı Agent İzleri)
        term: {
          DEFAULT: "#17150F",
          raised: "#201C14",
          line: "#2C271C",
        },
      },
    },
  },
  plugins: [],
};

export default config;

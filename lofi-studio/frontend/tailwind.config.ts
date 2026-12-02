import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#090B16",
        surface: { DEFAULT: "#121629", 2: "#181D35", 3: "#1F2542" },
        line: "rgba(155,114,255,0.16)",
        primary: { DEFAULT: "#9B72FF", soft: "rgba(155,114,255,0.14)" },
        secondary: { DEFAULT: "#40C9FF", soft: "rgba(64,201,255,0.12)" },
        accent: "#E879F9",
        fg: "#F4F4FF",
        muted: "#9AA0C3",
        ok: "#4ADE80",
        warn: "#FBBF24",
        bad: "#F87171",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "Segoe UI", "Roboto", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(155,114,255,.35), 0 8px 30px -8px rgba(155,114,255,.45)",
        card: "0 1px 0 rgba(255,255,255,.04) inset, 0 10px 30px -12px rgba(0,0,0,.6)",
      },
      borderRadius: { xl: "14px", "2xl": "18px" },
    },
  },
  plugins: [],
};
export default config;

import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#f6f5f1",
        ink: { DEFAULT: "#16181d", soft: "#4a4f59", mute: "#80858f" },
        line: "#e2e0d8",
        signal: { DEFAULT: "#f2c200", deep: "#b48f00", wash: "#fdf6d8" },
        ok: "#1f7a4d",
        bad: "#b3261e",
        hsrp: "#1d3f94",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      borderRadius: { DEFAULT: "6px" },
    },
  },
  plugins: [],
};

export default config;

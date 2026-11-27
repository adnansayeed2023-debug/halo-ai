import type { Config } from "tailwindcss";
import typography from "@tailwindcss/typography";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        halo: {
          50: "#eef6ff",
          100: "#d9eaff",
          400: "#5aa2ff",
          500: "#3b82f6",
          600: "#2563eb",
          700: "#1d4ed8",
        },
      },
      fontFamily: {
        sans: ["Inter", "Noto Sans Bengali", "Noto Naskh Arabic", "system-ui", "sans-serif"],
      },
      keyframes: {
        blink: { "0%,100%": { opacity: "1" }, "50%": { opacity: "0" } },
        fadein: { from: { opacity: "0", transform: "translateY(4px)" }, to: { opacity: "1", transform: "none" } },
      },
      animation: {
        blink: "blink 1s step-end infinite",
        fadein: "fadein .25s ease-out",
      },
    },
  },
  plugins: [typography],
};
export default config;

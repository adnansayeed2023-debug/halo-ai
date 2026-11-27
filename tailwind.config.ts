import type { Config } from "tailwindcss";
import typography from "@tailwindcss/typography";

/*
 * Halo design tokens
 * - "zinc" is re-tuned into indigo-tinted neutrals, so every surface in the app
 *   sits in the dusk-sky family instead of flat grey.
 * - "halo" is the indigo-violet primary (buttons, links, focus).
 * - "gold" is the light of the halo: used sparingly (send button, ring, highlights).
 */
const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        zinc: {
          50: "#F7F6FF",
          100: "#EEECFB",
          200: "#DEDBF3",
          300: "#C4C0E3",
          400: "#9A94C4",
          500: "#726BA3",
          600: "#565085",
          700: "#3D3870",
          800: "#2A2659",
          900: "#1E1A48",
          950: "#14123A",
        },
        halo: {
          50: "#F0EEFF",
          100: "#E2DEFF",
          400: "#8F84FF",
          500: "#6E5FF5",
          600: "#5A49E6",
          700: "#4834C9",
        },
        gold: {
          200: "#FBE7B5",
          300: "#F8D888",
          400: "#F2C14E",
          500: "#E2A82B",
          600: "#B9851A",
        },
      },
      fontFamily: {
        sans: ["Onest", "Noto Sans Bengali", "Noto Naskh Arabic", "system-ui", "sans-serif"],
        display: ["Bricolage Grotesque", "Onest", "Noto Sans Bengali", "system-ui", "sans-serif"],
      },
      keyframes: {
        fadein: { from: { opacity: "0", transform: "translateY(4px)" }, to: { opacity: "1", transform: "none" } },
        tilt: {
          "0%,100%": { transform: "rotate(-8deg) scaleY(1)" },
          "50%": { transform: "rotate(6deg) scaleY(0.82)" },
        },
        spinslow: { to: { transform: "rotate(360deg)" } },
        rise: { from: { opacity: "0", transform: "translateY(18px)" }, to: { opacity: "1", transform: "none" } },
      },
      animation: {
        fadein: "fadein .25s ease-out",
        tilt: "tilt 9s ease-in-out infinite",
        spinslow: "spinslow 1.4s linear infinite",
        rise: "rise .9s cubic-bezier(.2,.7,.2,1) both",
      },
    },
  },
  plugins: [typography],
};
export default config;

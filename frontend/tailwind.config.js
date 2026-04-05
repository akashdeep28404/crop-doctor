/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          950: "#042a2a",
          900: "#063f3e",
          800: "#0a5c52",
          700: "#0f766e",
          600: "#14a89b",
          500: "#2dd4bf",
          200: "#99f6e4",
          100: "#ccfbf1",
          50: "#f0fdfa",
        },
        wheat: {
          600: "#b45309",
          500: "#d97706",
          400: "#f59e0b",
          300: "#fcd34d",
        },
        cream: {
          100: "#f7f3eb",
          50: "#fdfbf7",
        },
      },
      fontFamily: {
        display: ["Fraunces", "Georgia", "serif"],
        sans: ["Outfit", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 4px 24px -4px rgba(6, 63, 62, 0.12), 0 8px 32px -8px rgba(6, 63, 62, 0.08)",
        glow: "0 0 40px -8px rgba(20, 168, 155, 0.45)",
        card: "0 2px 8px rgba(6, 63, 62, 0.06), 0 12px 40px rgba(6, 63, 62, 0.08)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(16px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-8px)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        "spin-slow": {
          "100%": { transform: "rotate(360deg)" },
        },
        "gradient-shift": {
          "0%, 100%": { backgroundPosition: "0% 50%" },
          "50%": { backgroundPosition: "100% 50%" },
        },
        pulseSoft: {
          "0%, 100%": { opacity: "1", boxShadow: "0 0 0 0 rgba(20, 168, 155, 0.35)" },
          "50%": { opacity: "0.95", boxShadow: "0 0 0 12px rgba(20, 168, 155, 0)" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards",
        "fade-in": "fade-in 0.45s ease-out forwards",
        float: "float 5s ease-in-out infinite",
        shimmer: "shimmer 2.5s ease-in-out infinite",
        "spin-slow": "spin-slow 1.1s linear infinite",
        "gradient-shift": "gradient-shift 12s ease infinite",
        "pulse-soft": "pulseSoft 2.5s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

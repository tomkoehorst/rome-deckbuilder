const v = (n) => `var(--${n})`;
module.exports = {
  content: ["./src/**/*.{ts,tsx}"],
  safelist: ["bg-panel", "bg-sage", "bg-lav", "bg-peach", "bg-powder", "bg-butter", "bg-coral", "bg-stone"],
  theme: {
    extend: {
      colors: Object.fromEntries(
        ["bg", "panel", "ink", "mute", "sage", "lav", "peach", "powder", "butter", "coral", "stone", "line", "scrim", "up", "down"].map((n) => [n, ({ opacityValue }) => (opacityValue === undefined || opacityValue === "1" ? v(n) : `color-mix(in srgb, ${v(n)} calc(${opacityValue} * 100%), transparent)`)])
      ),
      fontFamily: { sans: ["Nunito", "system-ui", "sans-serif"], display: ["Cinzel", "Georgia", "serif"] },
      boxShadow: {
        soft: "0 2px 4px rgba(61,58,68,.06), 0 8px 24px rgba(61,58,68,.08)",
        lift: "0 6px 12px rgba(61,58,68,.10), 0 18px 40px rgba(61,58,68,.16)",
      },
    },
  },
};

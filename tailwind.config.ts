import type { Config } from "tailwindcss";

// Token màu theo design system "English Garden" trên Stitch
// (project 8225666561380369084). Giữ tên cũ (leaf, grass, sky, sun, petal,
// soil, ink) để không phá các trang hiện có; thêm token mới cho thiết kế v2.
const config: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        garden: {
          // Xanh chính. `deep` dùng cho nền nút/chữ xanh trên nền trắng
          // (tương phản ~6.5:1 với chữ trắng, đạt AA).
          deep: "#086b43",
          leaf: "#2f855a",
          grass: "#38a169",
          mint: "#e6fffa",
          meadow: "#f3f9f4", // nền trang chủ
          line: "#d4eadb", // viền thẻ nhạt
          sky: "#e2f3fd", // nền màn làm bài
          sun: "#ecc94b", // vàng nắng: vòng đang học, nút phụ
          amber: "#b7791f", // viền/bóng vàng đậm
          cream: "#fffbeb", // nền phản hồi "cùng xem lại"
          petal: "#ff7aa8",
          soil: "#4a5d52", // chữ phụ (tương phản ≥4.5:1 trên trắng)
          ink: "#1a2e24", // chữ chính
        },
      },
      fontFamily: {
        rounded: ["var(--font-rounded)", "ui-rounded", "system-ui", "sans-serif"],
      },
      borderRadius: {
        bubble: "1.5rem",
        card: "2rem",
      },
      boxShadow: {
        // Bóng "bấm lún" cho nút (Surface Tier 2 trong design system).
        press: "0 5px 0 #05442b",
        "press-sun": "0 5px 0 #b7791f",
        "press-soft": "0 4px 0 #cbd5e0",
        // Bóng mềm cho thẻ (Surface Tier 1).
        soft: "0 12px 28px -8px rgba(26, 46, 36, 0.12), 0 6px 10px -6px rgba(26, 46, 36, 0.06)",
      },
      keyframes: {
        "eg-pulse-ring": {
          "0%, 100%": { transform: "scale(1)", opacity: "0.85" },
          "50%": { transform: "scale(1.15)", opacity: "0.35" },
        },
      },
      animation: {
        "pulse-ring": "eg-pulse-ring 2s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;

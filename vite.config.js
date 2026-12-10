import { defineConfig } from "vite";

// base relative : fonctionne sur GitHub Pages sans connaître le nom du dépôt
export default defineConfig({
  base: "/VR_2026/",
  build: {
    cssMinify: false,
  },
  css: {
    transformer: "postcss",
  },
});

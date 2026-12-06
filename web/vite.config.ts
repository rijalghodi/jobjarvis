import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig } from "vite-plus";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "./src") },
  },
  lint: {
    ignorePatterns: ["public/**"],
    options: { denyWarnings: true, typeAware: true, typeCheck: true },
  },
  fmt: {
    printWidth: 120,
    tabWidth: 4,
    singleQuote: true,
    ignorePatterns: ["**/*.md", "resources/views/**"],
  },
  server: {
    port: 5173,
    // The API lives on the Python app; in production both are the same origin.
    proxy: { "/api": "http://localhost:8000" },
  },
});

import path from "path"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from "vite"

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    // Force a single copy of React to avoid "Invalid hook call" errors
    // when multiple packages (e.g. motion + framer-motion) each try to import React
    dedupe: ["react", "react-dom"],
  },
})
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  // 使用相對路徑，讓建置結果可以放在 GitHub Pages 的子路徑（/split-helper/）下
  base: './',
  plugins: [react(), tailwindcss()],
})

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  // относительные пути: сборку можно открыть с любого адреса (GitHub Pages, nginx, локально)
  base: './',
  plugins: [vue()],
  server: {
    // markdown с вопросами лежит в корне репозитория, на уровень выше
    fs: { allow: ['..'] },
  },
})

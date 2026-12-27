import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  root: 'src/ui',
  plugins: [react()],
  build: { outDir: '../../out/ui', emptyOutDir: true, assetsInlineLimit: 0 },
})

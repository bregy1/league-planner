import { defineConfig } from 'vite'

export default defineConfig({
  ssr: { noExternal: true, external: ['electron', 'better-sqlite3'] },
  build: {
    ssr: 'src/main/main.ts',
    outDir: 'out/main',
    emptyOutDir: true,
    target: 'node24',
    rollupOptions: { output: { format: 'es', entryFileNames: 'main.js' } },
  },
})

import { defineConfig } from 'vite'

// A sandboxed preload script must be one CommonJS file.
export default defineConfig({
  ssr: { noExternal: true, external: ['electron'] },
  build: {
    ssr: 'src/main/preload.ts',
    outDir: 'out/preload',
    emptyOutDir: true,
    target: 'node24',
    rollupOptions: { output: { format: 'cjs', entryFileNames: 'preload.cjs' } },
  },
})

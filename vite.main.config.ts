import { defineConfig } from 'vite'

export default defineConfig({
  ssr: { noExternal: true, external: ['electron', 'better-sqlite3'] },
  build: {
    ssr: 'src/main/main.ts',
    outDir: 'out/main',
    emptyOutDir: true,
    target: 'node24',
    // electron-updater stays outside without being looked for: only the installed app loads it, and `npm start` also
    // works where it is not installed. spec: SET-024.S5
    rollupOptions: { external: ['electron-updater'], output: { format: 'es', entryFileNames: 'main.js' } },
  },
})

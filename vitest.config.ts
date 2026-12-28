import { defineConfig } from 'vitest/config'

// Some tests load hundreds of matches, which takes a while when the computer is busy.
export default defineConfig({ test: { include: ['tests/logic/**/*.test.ts'], globalSetup: 'tests/tempFolder.ts', testTimeout: 30_000 } })

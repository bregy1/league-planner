import { defineConfig } from '@playwright/test'

// Every test starts its own app with its own data folder, so they can run side by side.
export default defineConfig({
  testDir: 'tests/app',
  globalSetup: './tests/tempFolder.ts',
  fullyParallel: true,
  workers: 4,
  timeout: 30_000,
  reporter: 'list',
})

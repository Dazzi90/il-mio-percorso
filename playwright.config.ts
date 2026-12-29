import { defineConfig, devices } from '@playwright/test'
export default defineConfig({
  testDir: 'e2e', workers: 3, fullyParallel: true, timeout: 45_000, reporter: 'list',
  use: { ...devices['Pixel 7'], baseURL: 'http://localhost:4173', locale: 'it-IT', timezoneId: 'Europe/Rome', acceptDownloads: true, trace: 'off' },
  webServer: { command: 'npm run preview', url: 'http://localhost:4173', reuseExistingServer: true },
})

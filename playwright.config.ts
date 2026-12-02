// Browser tests: the built website (vite preview) + the real server with a fake AI (e2e/fake-server.ts).
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
    permissions: ['camera', 'microphone'],
    launchOptions: {
      args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
      // Optional: use an already installed Chrome (e.g. PW_CHROME=/usr/bin/google-chrome)
      executablePath: process.env.PW_CHROME || undefined,
    },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } } }],
  webServer: [
    { command: 'npx tsx e2e/fake-server.ts', port: 3002, reuseExistingServer: !process.env.CI },
    {
      command: 'npx vite build && npx vite preview --port 4173 --strictPort',
      port: 4173,
      timeout: 180_000,
      reuseExistingServer: !process.env.CI,
      env: { VITE_SUPABASE_URL: 'https://test.supabase.co', VITE_SUPABASE_ANON_KEY: 'test-anon-key' },
    },
  ],
});

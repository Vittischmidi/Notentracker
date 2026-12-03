import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/browser',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: process.env.PLANNER_STATIC_TEST === '1' ? 'https://planner.test' : 'http://127.0.0.1:3000',
    channel: 'chrome',
    viewport: { width: 390, height: 844 },
    timezoneId: 'Europe/Zurich',
    locale: 'de-CH',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: process.env.PLANNER_STATIC_TEST === '1' ? undefined : {
    command: 'node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3000',
    url: 'http://127.0.0.1:3000',
    env: { NEXT_PUBLIC_SUPABASE_URL: 'https://accounts.example.invalid', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'test-only' },
    reuseExistingServer: false,
  },
});


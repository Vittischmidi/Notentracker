import {defineConfig} from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: 'semester.spec.ts',
  workers: 1,
  timeout: 90000,
  use: {channel:'chrome', locale:'de-CH', timezoneId:'Europe/Zurich'},
});

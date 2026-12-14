// @ts-check
const { defineConfig } = require('@playwright/test');

const API_PORT = 4100, WEB_PORT = 4173;
module.exports = defineConfig({
  testDir: './e2e',
  timeout: 30000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: `http://localhost:${WEB_PORT}`, trace: 'retain-on-failure', screenshot: 'only-on-failure', locale: 'es-GT' },
  projects: [
    { name: 'api', testMatch: /api\.spec\.js/ },
    { name: 'chromium', testMatch: /ui\.spec\.js/, use: { browserName: 'chromium' } },
    { name: 'mobile', testMatch: /mobile\.spec\.js/, use: { browserName: 'chromium', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: [
    { command: 'node e2e/start-backend.js', url: `http://localhost:${API_PORT}/api/config`, reuseExistingServer: false, timeout: 60000, stdout: 'pipe' },
    { command: 'node e2e/start-frontend.js', url: `http://localhost:${WEB_PORT}`, reuseExistingServer: false, timeout: 120000 },
  ],
});

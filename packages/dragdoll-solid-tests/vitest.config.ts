import { webdriverio } from '@vitest/browser-webdriverio';
import solid from 'vite-plugin-solid';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [solid()],
  test: {
    browser: {
      enabled: true,
      headless: true,
      // Vitest switches frames with the WebDriver Classic API.
      provider: webdriverio({ capabilities: { 'wdio:enforceWebDriverClassic': true } }),
      instances: [{ browser: 'chrome' }, { browser: 'firefox' }],
    },
  },
});

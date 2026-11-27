import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests against the demo site. Runs only against the
 * committed cache (no live model calls, no API key needed) — see
 * tests/e2e/README.md for which steps are exercised for real today
 * versus shown as a pending card until agents:warm has run.
 */
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  // Fails the whole run if any e2e test causes a live call to the Anthropic
  // API (see tests/e2e/no-network-guard.cjs, loaded into the server process
  // below). globalSetup clears any sentinel left by a previous run.
  globalSetup: "./tests/e2e/global-setup.ts",
  globalTeardown: "./tests/e2e/global-teardown.ts",
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run build && npm run start",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      NODE_OPTIONS: "--require ./tests/e2e/no-network-guard.cjs",
      // A fixed, fake address so the "Request a pilot" button is testable
      // here without needing the real production PILOT_CONTACT_EMAIL. Keeps
      // a "+" like the real address does, so the encoding tests are real.
      PILOT_CONTACT_EMAIL: "pilot+test@example.com",
    },
  },
});

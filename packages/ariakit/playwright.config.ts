import { defineConfig, devices } from "@playwright/test";

const CI = !!process.env.CI;

export default defineConfig({
  testDir: "e2e",
  testMatch: "*.e2e.ts",
  globalSetup: "./e2e/setup.ts",
  // All tests share one server, and some of them change its newest version. For
  // the same reason, two runs at the same time disturb each other.
  workers: 1,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  // Some tests install the packages of a project and build it.
  timeout: 3 * 60 * 1000,
  expect: { timeout: 15 * 1000 },
  reporter: CI ? [["github"], ["list"]] : [["list"]],
  use: {
    ...devices["Desktop Chrome"],
    channel: "chromium",
    // Without a limit of its own, a stuck action takes the time of its test.
    actionTimeout: 30 * 1000,
    navigationTimeout: 30 * 1000,
    screenshot: "only-on-failure",
    trace: "on-first-retry",
  },
});

import path from "node:path";
import { defineConfig, devices } from "@playwright/test";
import type { ComparisonOptions } from "@visonaut/playwright";
import { measureEnvironment } from "@visonaut/playwright/environment";
import {
  desktopEngines,
  getPlaywrightTestMatch,
  getVisualTag,
} from "./src/test-utils/test-files.ts";

if (process.argv.includes("--headed")) {
  process.env.PWHEADED = "true";
}

// Playwright waits for document.fonts.ready before each screenshot, and Firefox
// can leave that promise pending after a navigation. visual() waits for the
// font faces themselves instead.
// https://github.com/microsoft/playwright/issues/35200#issuecomment-2726751684
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY = "1";

const CI = !!process.env.CI;
const HEADED = process.env.PWHEADED === "true";
const slowMo = HEADED ? 150 : undefined;
const PERF = process.env.PERF_TEST === "true";
const port = Number(process.env.APP_PORT) || 4321;
const nextjsPort = Number(process.env.NEXTJS_PORT) || 3000;
// In CI, pin workerd inspectors outside the ephemeral port range so another
// process cannot claim a preselected port before workerd binds it. Keep local
// ports dynamic so concurrent worktrees do not collide.
const inspectorPort = Number(process.env.APP_INSPECTOR_PORT) || (CI ? 9339 : 0);
const nextjsInspectorPort =
  Number(process.env.NEXTJS_INSPECTOR_PORT) || (CI ? 9340 : 0);

function requiredEnv(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required for Visonaut capture`);
  return value;
}

function getVisualProject() {
  const value = requiredEnv("VISUAL_PROJECT");
  const project = desktopEngines.find((engine) => engine === value);
  if (!project) throw new Error(`No Visonaut capture for project ${value}`);
  return project;
}

// Each Visual Capture job in app.yml submits one project as a Visonaut shard.
const visualProject =
  CI && process.env.VISUAL_TEST === "true" ? getVisualProject() : undefined;
const captureDirectory = visualProject
  ? path.join(requiredEnv("RUNNER_TEMP"), "visonaut")
  : undefined;
const captureEnvironment = captureDirectory
  ? await measureEnvironment({
      appPackageFile: path.join(process.cwd(), "package.json"),
      applicationFontPackage: "@fontsource-variable/geist",
      outputDirectory: captureDirectory,
    })
  : undefined;
const comparisonDefaults = {
  threshold: 0.2,
  maxDiffPixels: 0,
} satisfies ComparisonOptions;
const visualMetadata = captureEnvironment
  ? { visonaut: { profile: captureEnvironment.profile, comparisonDefaults } }
  : undefined;

function inspectorPortArg(port: number) {
  if (!port) return "";
  return ` --inspector-port ${port}`;
}

export default defineConfig({
  fullyParallel: !HEADED && !PERF,
  workers: HEADED || PERF ? 1 : CI ? "100%" : "80%",
  forbidOnly: CI,
  reportSlowTests: null,
  reporter: visualProject
    ? [
        ["github"],
        // Without a TTY, list prints one line with the duration per test result.
        ["list"],
        [
          "@visonaut/playwright/reporter",
          {
            outputFile: path.join(captureDirectory!, "manifest.json"),
            run: {
              repository: requiredEnv("GITHUB_REPOSITORY"),
              repositoryId: requiredEnv("GITHUB_REPOSITORY_ID"),
              workflowRunId: requiredEnv("GITHUB_RUN_ID"),
              workflowAttempt: Number(requiredEnv("GITHUB_RUN_ATTEMPT")),
              testedSha: requiredEnv("GITHUB_SHA"),
            },
            shard: {
              key: visualProject,
              jobId: "1",
              sourceAttempt: Number(requiredEnv("GITHUB_RUN_ATTEMPT")),
            },
            discovery: {
              repositoryRoot: path.resolve(process.cwd(), ".."),
              expectedProjects: [visualProject],
              expectedInvocation: [
                "--project",
                visualProject,
                "--grep",
                getVisualTag(visualProject),
                "--output",
                "test-results/test-visual",
              ],
            },
          },
        ],
      ]
    : CI
      ? [["github"], ["list"]]
      : [["list"]],
  retries: 1,
  testDir: "src",
  snapshotPathTemplate: "{testDir}/{testFileDir}/__snapshots__/{arg}{ext}",
  webServer: [
    {
      command: `pnpm run preview --port ${port}`,
      env: {
        APP_INSPECTOR_PORT: String(inspectorPort),
        NEXTJS_PORT: String(nextjsPort),
      },
      reuseExistingServer: !CI,
      stdout: "ignore",
      port,
    },
    {
      command: `pnpm -F nextjs exec opennextjs-cloudflare preview --port ${nextjsPort}${inspectorPortArg(nextjsInspectorPort)}`,
      reuseExistingServer: !CI,
      stdout: "ignore",
      port: nextjsPort,
    },
  ],
  use: {
    baseURL: `http://localhost:${port}`,
    screenshot: "only-on-failure",
    trace: "on-first-retry",
    launchOptions: {
      slowMo,
    },
  },
  // The trusted reporter checks the configured project list, not only the
  // projects selected by Playwright's command-line flags.
  projects: PERF
    ? [
        {
          name: "perf",
          testMatch: getPlaywrightTestMatch("chrome", "perf"),
          use: {
            ...devices["Desktop Chrome"],
            launchOptions: {
              args: [
                "--enable-precise-memory-info",
                // Each sample has its own context, without a route for the
                // photos of the examples. They fail at once instead.
                "--host-resolver-rules=MAP images.unsplash.com ~NOTFOUND",
              ],
            },
            // Fail a wedged navigation fast instead of letting it consume the
            // whole test budget; healthy CI page loads finish in a few seconds.
            // Iteration contexts bound their navigations the same way in
            // ariakit-scripts perf.ts.
            navigationTimeout: 30_000,
            // Tracing a retried attempt would add overhead to the retried
            // measurement and distort its metrics.
            trace: "off",
          },
          // One fresh-worker retry recovers a wedged browser. Failed attempts
          // write no results, so partial measurements cannot be double-counted.
          retries: 1,
          // Script-profile tests do over 100s of real work on slow runners.
          // This is headroom over observed durations, not a hang allowance:
          // navigations are bounded above. CI perf runs pass the same value via
          // --timeout in perf.yml (PLAYWRIGHT_TEST_TIMEOUT), which takes
          // precedence, so keep the two in sync.
          timeout: 180_000,
        },
      ]
    : [
        {
          name: "chrome",
          expect: { toHaveScreenshot: comparisonDefaults },
          metadata: visualMetadata,
          testMatch: getPlaywrightTestMatch("chrome", "e2e"),
          use: {
            ...devices["Desktop Chrome"],
            // Headless Shell can complete a browser-created new-tab navigation
            // without Playwright initializing its Page.
            channel: "chromium",
          },
        },
        {
          name: "firefox",
          expect: { toHaveScreenshot: comparisonDefaults },
          metadata: visualMetadata,
          testMatch: getPlaywrightTestMatch("firefox", "e2e"),
          retries: CI ? 2 : 1,
          use: devices["Desktop Firefox"],
        },
        {
          name: "safari",
          expect: { toHaveScreenshot: comparisonDefaults },
          metadata: visualMetadata,
          testMatch: getPlaywrightTestMatch("safari", "e2e"),
          use: {
            ...devices["Desktop Safari"],
            launchOptions: {
              slowMo,
              // Healthy macOS CI launches complete initial page setup within 24
              // seconds; fail a wedged WebKit process without waiting for
              // Playwright's three-minute default.
              timeout: CI ? 45_000 : undefined,
            },
          },
          retries: CI ? 3 : 1,
        },
        {
          name: "ios",
          testMatch: getPlaywrightTestMatch("ios", "e2e"),
          use: devices["iPhone 13 Pro Max"],
        },
        {
          name: "android",
          testMatch: getPlaywrightTestMatch("android", "e2e"),
          use: devices["Pixel 5"],
        },
      ].filter((project) => !visualProject || project.name === visualProject),
});

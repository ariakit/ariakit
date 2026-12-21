import {
  appendResults,
  createPerfMeasure,
  createPerfPageLoadMeasure,
} from "@ariakit/scripts/perf";
import type {
  PerfMeasureCallback,
  PerfMeasureOptions,
  PerfMetrics,
  PerfResult,
} from "@ariakit/scripts/perf";
import { test as base } from "@playwright/test";
import { visual } from "./visual.ts";
import type { ScreenshotOptions } from "./visual.ts";

// Each iteration runs in a fresh browser context. A callback with no parameters
// can accidentally act on the test fixture's page instead.
function checkCallback(callback?: PerfMeasureCallback) {
  if (callback?.length === 0) {
    throw new Error(
      "Perf callbacks must accept the page for the current iteration",
    );
  }
}

export const test = base.extend<{
  visual: (options: ScreenshotOptions) => Promise<void>;
  perf: {
    measure: (
      interaction: PerfMeasureCallback,
      options?: PerfMeasureOptions,
    ) => Promise<PerfMetrics>;
    measurePageLoad: (options?: PerfMeasureOptions) => Promise<PerfMetrics>;
  };
}>({
  visual: async ({ page }, use, testInfo) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await use((options) => visual(page, options, testInfo));
  },

  // Lazy fixture: no browser contexts or CDP sessions are created until
  // measure() is called, so existing visual tests pay zero overhead.
  perf: async ({ page }, use, testInfo) => {
    const results: PerfResult[] = [];
    await use({
      measure: (interaction, options) => {
        checkCallback(interaction);
        checkCallback(options?.setup);
        checkCallback(options?.verify);
        return createPerfMeasure(page, interaction, results, testInfo, options);
      },
      measurePageLoad: (options) => {
        checkCallback(options?.setup);
        checkCallback(options?.verify);
        return createPerfPageLoadMeasure(page, results, testInfo, options);
      },
    });
    // Only record results for passing attempts. A failed attempt is retried in
    // a fresh worker, so appending its partial results (measures that succeeded
    // before the failure in a multi-measure test) would count them again when
    // the retry passes and records the full set.
    const passed = testInfo.status === testInfo.expectedStatus;
    if (passed && results.length > 0) {
      appendResults(results, testInfo);
    }
  },
});

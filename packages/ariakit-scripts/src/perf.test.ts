import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { errors } from "@playwright/test";
import type { CDPSession, Page, TestInfo } from "@playwright/test";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  appendResults,
  formatPerfTitlePath,
  getPerfProfileBaseLabel,
  getPerfProfileMode,
  getIntegerEnv,
  getPerfSamplingOptions,
  getUniquePerfLabel,
  isNavigationTimeoutError,
  isPerfProfileLabel,
  parseScriptProfile,
  resolveScriptProfileSourceMaps,
  settleQuiescent,
} from "./perf.ts";
import type { PerfResult } from "./perf.ts";

const envName = "PERF_ITERATIONS";
const envNames = [
  envName,
  "PERF_TIMINGS_ONLY",
  "PERF_WARMUP",
  "PERF_SCRIPT_PROFILE",
  "PERF_SCRIPT_PROFILE_ITERATIONS",
  "PERF_SCRIPT_PROFILE_WARMUP",
  "PERF_SELECTOR_PROFILE",
  "PERF_CSS_SELECTOR_PROFILE",
];
const originalValues = new Map(
  envNames.map((name) => [name, process.env[name]]),
);

// Importing `@playwright/test` under Happy DOM requests its default origin
// (http://localhost:3000) and emits an unhandled connection error before any
// test runs. Vitest still reports success, so keep this guard executable.
test("runs without DOM shims", () => {
  expect(globalThis.document).toBeUndefined();
});

function clearPerfEnv() {
  for (const name of envNames) {
    delete process.env[name];
  }
}

beforeEach(() => {
  clearPerfEnv();
});

afterEach(() => {
  for (const name of envNames) {
    const originalValue = originalValues.get(name);
    if (originalValue == null) {
      delete process.env[name];
    } else {
      process.env[name] = originalValue;
    }
  }
});

test("prunes an earlier attempt's results when a retried test records", () => {
  const makeResult = (testTitle: string): PerfResult => ({
    testFile: "src/sandbox/combobox-select-perf/perf-chrome.ts",
    testTitle,
    label: testTitle,
    metrics: { scripting: 1, rendering: 1, inp: 0, total: 2 },
    raw: [],
  });
  // The worker index is the only TestInfo field appendResults reads.
  const workerInfo = (workerIndex: number) =>
    ({ workerIndex }) as unknown as TestInfo;
  const workDir = mkdtempSync(path.join(tmpdir(), "perf-results-"));
  const resultsDir = path.join(workDir, ".perf-results");
  const cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(workDir);
  const originalResultsFile = process.env.PERF_RESULTS_FILE;
  process.env.PERF_RESULTS_FILE = "current-1-j0.json";
  const readTitles = (workerIndex: number) => {
    const filePath = path.join(
      resultsDir,
      `current-1-j0-worker${workerIndex}.json`,
    );
    if (!existsSync(filePath)) return null;
    const entries: PerfResult[] = JSON.parse(readFileSync(filePath, "utf-8"));
    return entries.map((entry) => entry.testTitle);
  };
  try {
    // Worker 0: an attempt records two tests, then one of them is retried in
    // worker 1 (a pass whose later fixture teardown failed still appends).
    appendResults([makeResult("mount"), makeResult("open")], workerInfo(0));
    appendResults([makeResult("open")], workerInfo(1));
    expect(readTitles(0)).toEqual(["mount"]);
    expect(readTitles(1)).toEqual(["open"]);

    // A retry that supersedes every entry removes the stale file entirely.
    appendResults([makeResult("mount")], workerInfo(2));
    expect(readTitles(0)).toBeNull();
    expect(readTitles(1)).toEqual(["open"]);
    expect(readTitles(2)).toEqual(["mount"]);
  } finally {
    cwdSpy.mockRestore();
    if (originalResultsFile == null) {
      delete process.env.PERF_RESULTS_FILE;
    } else {
      process.env.PERF_RESULTS_FILE = originalResultsFile;
    }
    rmSync(workDir, { recursive: true, force: true });
  }
});

test("detects navigation timeouts by class and message", () => {
  // Real navigation timeout message format, verified against Playwright:
  // bounded goto on a hanging server throws errors.TimeoutError with a
  // "page.goto:"-prefixed message.
  const navigationTimeout = new errors.TimeoutError(
    "page.goto: Timeout 30000ms exceeded.\nCall log:\n  - navigating to ...",
  );
  expect(isNavigationTimeoutError(navigationTimeout)).toBe(true);

  // Same message on a plain Error must not match: only Playwright timeouts are
  // transient navigation stalls.
  const plainError = new Error("page.goto: Timeout 30000ms exceeded.");
  expect(isNavigationTimeoutError(plainError)).toBe(false);

  // Non-navigation Playwright timeouts (interactions, verify steps) must not be
  // retried; they can reflect real behavior of the measured code.
  const clickTimeout = new errors.TimeoutError(
    'locator.click: Timeout 5000ms exceeded.\nCall log:\n  - waiting for locator("#nope")',
  );
  expect(isNavigationTimeoutError(clickTimeout)).toBe(false);
  const loadStateTimeout = new errors.TimeoutError(
    "page.waitForLoadState: Timeout 5000ms exceeded.",
  );
  expect(isNavigationTimeoutError(loadStateTimeout)).toBe(false);

  expect(isNavigationTimeoutError(undefined)).toBe(false);
  expect(isNavigationTimeoutError("page.goto: timeout")).toBe(false);
});

test("gets integer env values with range validation", () => {
  process.env[envName] = "3";
  expect(getIntegerEnv(envName, 10, { min: 1 })).toBe(3);

  for (const value of ["", "2.5", "0", "-1"]) {
    process.env[envName] = value;
    expect(getIntegerEnv(envName, 10, { min: 1 })).toBe(10);
  }

  process.env[envName] = "0";
  expect(getIntegerEnv(envName, 1, { min: 0 })).toBe(0);
});

test("gets built-in perf sampling defaults", () => {
  expect(getPerfSamplingOptions()).toEqual({
    iterations: 10,
    warmup: 1,
  });
  expect(getPerfSamplingOptions({ scriptProfile: true })).toEqual({
    iterations: 3,
    warmup: 0,
  });
});

test("gets env perf sampling options", () => {
  process.env.PERF_ITERATIONS = "5";
  process.env.PERF_WARMUP = "2";

  expect(getPerfSamplingOptions()).toEqual({
    iterations: 5,
    warmup: 2,
  });
  expect(getPerfSamplingOptions({ scriptProfile: true })).toEqual({
    iterations: 3,
    warmup: 0,
  });
});

test("overrides script profile perf sampling options", () => {
  process.env.PERF_ITERATIONS = "5";
  process.env.PERF_WARMUP = "1";
  process.env.PERF_SCRIPT_PROFILE_ITERATIONS = "4";
  process.env.PERF_SCRIPT_PROFILE_WARMUP = "1";

  expect(getPerfSamplingOptions({ scriptProfile: true })).toEqual({
    iterations: 4,
    warmup: 1,
  });
  expect(getPerfSamplingOptions({ iterations: 2, warmup: 2 })).toEqual({
    iterations: 2,
    warmup: 2,
  });
  expect(
    getPerfSamplingOptions({
      iterations: 2,
      warmup: 2,
      scriptProfile: true,
    }),
  ).toEqual({
    iterations: 2,
    warmup: 2,
  });
});

test("preserves explicit invalid perf sampling options", () => {
  expect(
    getPerfSamplingOptions({
      // @ts-expect-error Preserve runtime validation for invalid callers.
      iterations: null,
      // @ts-expect-error Preserve runtime validation for invalid callers.
      warmup: null,
    }),
  ).toEqual({
    iterations: null,
    warmup: null,
  });
});

test("resolves duplicate perf labels with exact label counts", () => {
  expect(getUniquePerfLabel(["foo #2"], "foo")).toBe("foo");
  expect(getUniquePerfLabel(["foo", "foo #2"], "foo")).toBe("foo #3");
  expect(getUniquePerfLabel(["foo", "foo #3"], "foo")).toBe("foo #2");
});

test("formats perf title paths", () => {
  expect(
    formatPerfTitlePath([
      "sandbox/dialog-perf/perf-chrome.ts",
      "react",
      "open dialog",
    ]),
  ).toBe("dialog-perf > react > open dialog");
  expect(
    formatPerfTitlePath([
      "app/src/sandbox/dialog-perf/perf-chrome.ts",
      "react",
      "open dialog",
    ]),
  ).toBe("dialog-perf > react > open dialog");
  expect(formatPerfTitlePath(["example.ts", "a/b"])).toBe("example.ts > a/b");
});

test("detects profile-only labels", () => {
  expect(getPerfProfileBaseLabel("open dialog (script profile)")).toBe(
    "open dialog",
  );
  expect(getPerfProfileBaseLabel("open dialog (selector profile)")).toBe(
    "open dialog",
  );
  expect(getPerfProfileBaseLabel("open dialog")).toBe("open dialog");
  expect(isPerfProfileLabel("open dialog (script profile)")).toBe(true);
  expect(isPerfProfileLabel("open dialog")).toBe(false);
});

test("resolves explicit profile options as diagnostic iterations", () => {
  expect(
    getPerfProfileMode({ label: "open dialog", scriptProfile: true }),
  ).toMatchObject({
    profileOnly: false,
    scriptProfile: true,
    timingScriptProfile: false,
    diagnosticScriptProfile: true,
  });
  expect(
    getPerfProfileMode({
      label: "open dialog",
      selectorProfile: true,
    }),
  ).toMatchObject({
    profileOnly: false,
    selectorProfile: true,
    timingSelectorProfile: false,
    diagnosticSelectorProfile: true,
  });
});

test("keeps CI timing samples and skips diagnostic profiles", () => {
  process.env.PERF_TIMINGS_ONLY = "true";
  expect(
    getPerfProfileMode({
      label: "open dialog",
      scriptProfile: true,
      selectorProfile: true,
    }),
  ).toMatchObject({
    profileOnly: false,
    timingScriptProfile: false,
    timingSelectorProfile: false,
    diagnosticScriptProfile: false,
    diagnosticSelectorProfile: false,
  });
});

test("resolves env profile options as measured iterations", () => {
  process.env.PERF_SCRIPT_PROFILE = "1";
  process.env.PERF_SELECTOR_PROFILE = "1";

  expect(getPerfProfileMode({ label: "open dialog" })).toMatchObject({
    profileOnly: false,
    scriptProfile: true,
    selectorProfile: true,
    timingScriptProfile: true,
    timingSelectorProfile: true,
    diagnosticScriptProfile: false,
    diagnosticSelectorProfile: false,
  });
  expect(
    getPerfProfileMode({ label: "open dialog", scriptProfile: false }),
  ).toMatchObject({
    scriptProfile: false,
    selectorProfile: true,
    timingScriptProfile: false,
    timingSelectorProfile: true,
  });

  delete process.env.PERF_SELECTOR_PROFILE;
  process.env.PERF_CSS_SELECTOR_PROFILE = "true";
  expect(
    getPerfProfileMode({ label: "open dialog", scriptProfile: false }),
  ).toMatchObject({
    scriptProfile: false,
    selectorProfile: true,
    timingSelectorProfile: true,
  });
});

test("resolves profile-only labels as measured profile iterations", () => {
  expect(
    getPerfProfileMode({
      label: "open dialog (script profile)",
      scriptProfile: true,
    }),
  ).toMatchObject({
    profileOnly: true,
    scriptProfile: true,
    timingScriptProfile: true,
    diagnosticScriptProfile: false,
  });
});

test("does not double-count recursive script profile frames", () => {
  const callFrame = {
    functionName: "recursive",
    scriptId: "1",
    url: "https://example.com/app.js",
    lineNumber: 0,
    columnNumber: 0,
  };

  const profile = parseScriptProfile({
    nodes: [
      {
        id: 1,
        callFrame: {
          functionName: "(root)",
          scriptId: "0",
          url: "",
          lineNumber: 0,
          columnNumber: 0,
        },
        children: [2],
      },
      {
        id: 2,
        callFrame: {
          functionName: "wrapper",
          scriptId: "1",
          url: "https://example.com/app.js",
          lineNumber: 4,
          columnNumber: 0,
        },
        children: [3],
      },
      { id: 3, callFrame, children: [4] },
      { id: 4, callFrame },
    ],
    samples: [4],
    timeDeltas: [5000],
  });

  expect(profile).toContainEqual(
    expect.objectContaining({
      functionName: "recursive",
      url: "/app.js",
      line: 1,
      column: 1,
      selfTime: 5,
      totalTime: 5,
      hitCount: 1,
    }),
  );
  expect(profile).toContainEqual(
    expect.objectContaining({
      functionName: "wrapper",
      url: "/app.js",
      line: 5,
      column: 1,
      selfTime: 0,
      totalTime: 5,
      hitCount: 0,
    }),
  );
});

test("resolves script profile frames through source maps", async () => {
  const profile = parseScriptProfile({
    nodes: [
      {
        id: 1,
        callFrame: {
          functionName: "p",
          scriptId: "1",
          url: "https://example.com/_astro/dialog.abc.js",
          lineNumber: 0,
          columnNumber: 0,
        },
      },
    ],
    samples: [1],
    timeDeltas: [3000],
  });

  const resolved = await resolveScriptProfileSourceMaps(profile, {
    sourceMapUrls: new Map([["1", "dialog.abc.js.map"]]),
    loadSourceMap: async (url) => {
      expect(url).toBe("https://example.com/_astro/dialog.abc.js.map");
      return {
        version: 3,
        names: ["Dialog"],
        sources: ["../packages/ariakit-react-components/src/dialog/dialog.tsx"],
        mappings: "AAAAA",
      };
    },
  });

  expect(resolved).toHaveLength(1);
  expect(resolved[0]).toMatchObject({
    functionName: "Dialog",
    url: "packages/ariakit-react-components/src/dialog/dialog.tsx",
    line: 1,
    column: 1,
    generatedFunctionName: "p",
    generatedUrl: "https://example.com/_astro/dialog.abc.js",
    generatedLine: 1,
    generatedColumn: 1,
    sourceMapUrl: "https://example.com/_astro/dialog.abc.js.map",
    selfTime: 3,
    totalTime: 3,
    hitCount: 1,
  });
});

test("normalizes app source map URLs to repo paths", async () => {
  const profile = parseScriptProfile({
    nodes: [
      {
        id: 1,
        callFrame: {
          functionName: "p",
          scriptId: "1",
          url: "http://localhost:4321/_astro/dialog.js",
          lineNumber: 0,
          columnNumber: 0,
        },
      },
    ],
    samples: [1],
    timeDeltas: [1000],
  });

  const resolved = await resolveScriptProfileSourceMaps(profile, {
    sourceMapUrls: new Map([["1", "dialog.js.map"]]),
    loadSourceMap: async () => ({
      version: 3,
      names: ["DialogPerf"],
      sources: ["../../../src/sandbox/dialog-perf/index.react.tsx"],
      mappings: "AAAAA",
    }),
  });

  expect(resolved[0]).toMatchObject({
    functionName: "DialogPerf",
    url: "app/src/sandbox/dialog-perf/index.react.tsx",
    line: 1,
    column: 1,
  });
});

test("normalizes served app source map URLs to repo paths", async () => {
  const profile = parseScriptProfile({
    nodes: [
      {
        id: 1,
        callFrame: {
          functionName: "p",
          scriptId: "1",
          url: "http://localhost:4321/_astro/dialog.js",
          lineNumber: 0,
          columnNumber: 0,
        },
      },
    ],
    samples: [1],
    timeDeltas: [1000],
  });

  const resolved = await resolveScriptProfileSourceMaps(profile, {
    sourceMapUrls: new Map([["1", "dialog.js.map"]]),
    loadSourceMap: async () => ({
      version: 3,
      names: ["DialogPerf"],
      sources: [
        "http://localhost:4321/src/sandbox/dialog-perf/index.react.tsx",
      ],
      mappings: "AAAAA",
    }),
  });

  expect(resolved[0]?.url).toBe("app/src/sandbox/dialog-perf/index.react.tsx");
});

test("reuses source map cache across script profile resolutions", async () => {
  const profile = parseScriptProfile({
    nodes: [
      {
        id: 1,
        callFrame: {
          functionName: "p",
          scriptId: "1",
          url: "https://example.com/_astro/dialog.js",
          lineNumber: 0,
          columnNumber: 0,
        },
      },
    ],
    samples: [1],
    timeDeltas: [1000],
  });
  let loadCount = 0;
  const options = {
    sourceMapUrls: new Map([["1", "dialog.js.map"]]),
    traceMapCache: new Map(),
    loadSourceMap: async () => {
      loadCount += 1;
      return {
        version: 3 as const,
        names: ["Dialog"],
        sources: ["../packages/ariakit-react-components/src/dialog/dialog.tsx"],
        mappings: "AAAAA",
      };
    },
  };

  await resolveScriptProfileSourceMaps(profile, options);
  await resolveScriptProfileSourceMaps(profile, options);

  expect(loadCount).toBe(1);
});

/**
 * Drives `settleQuiescent` with a scripted sequence of tracked-work values in
 * ms. The value at index `i` is returned by the i-th metrics read; the last
 * value repeats when polling outlasts the sequence.
 */
function createSettleHarness(
  trackedWorkMs: number[],
  metricName = "ScriptDuration",
) {
  let reads = 0;
  let waits = 0;
  const page = {
    evaluate: async () => {},
    waitForTimeout: async () => {
      waits += 1;
    },
  } as unknown as Page;
  const cdp = {
    send: async () => {
      const index = Math.min(reads, trackedWorkMs.length - 1);
      reads += 1;
      // Tracked metrics are reported by CDP in seconds.
      return {
        metrics: [
          { name: metricName, value: (trackedWorkMs[index] ?? 0) / 1000 },
        ],
      };
    },
  } as unknown as CDPSession;
  return {
    page,
    cdp,
    getWaits: () => waits,
  };
}

test("settle returns after consecutive quiet polls", async () => {
  const harness = createSettleHarness([100, 100, 100, 100]);
  await settleQuiescent(harness.page, harness.cdp);
  expect(harness.getWaits()).toBe(3);
});

test("settle keeps polling while work grows and stops once it settles", async () => {
  const harness = createSettleHarness([100, 300, 700, 700, 700, 700]);
  await settleQuiescent(harness.page, harness.cdp);
  expect(harness.getWaits()).toBe(5);
});

test("settle resets quiet detection when late work appears", async () => {
  const harness = createSettleHarness([100, 100, 500, 500, 500, 500]);
  await settleQuiescent(harness.page, harness.cdp);
  expect(harness.getWaits()).toBe(5);
});

test("settle treats sub-epsilon increases as quiet", async () => {
  const harness = createSettleHarness([100, 101, 101.5, 102]);
  await settleQuiescent(harness.page, harness.cdp);
  expect(harness.getWaits()).toBe(3);
});

test("settle counts non-script rendering work as activity", async () => {
  const harness = createSettleHarness(
    [100, 300, 700, 700, 700, 700],
    "RecalcStyleDuration",
  );
  await settleQuiescent(harness.page, harness.cdp);
  expect(harness.getWaits()).toBe(5);
});

test("settle stops at the max wait bound when work never settles", async () => {
  const values = Array.from({ length: 20 }, (_, i) => i * 10);
  const harness = createSettleHarness(values);
  await settleQuiescent(harness.page, harness.cdp, {
    pollInterval: 10,
    maxWait: 50,
  });
  expect(harness.getWaits()).toBe(5);
});

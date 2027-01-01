import { execFileSync } from "node:child_process";
import { mkdtempDisposableSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import {
  filterChromePerfTestList,
  getChromePerfMatrix,
  validateChromePerfManifests,
} from "./perf-matrix.ts";
import type { ChromePerfMatrixJob } from "./perf-matrix.ts";

function perfTest(file: string, titles: string[], tags: string[] = []) {
  return { tags, titlePath: () => ["", "perf", file, ...titles] };
}

test("runs the same tagged titles against an untagged baseline", () => {
  using directory = mkdtempDisposableSync(join(tmpdir(), "perf-matrix-"));
  const require = createRequire(import.meta.url);
  const output = join(directory.path, "output");
  const file = join(directory.path, "list.spec.js");
  const reporter = join(import.meta.dirname, "perf-matrix.ts");
  const listTests = (...args: string[]) =>
    execFileSync(
      process.execPath,
      [require.resolve("@playwright/test/cli"), "test", "--list", ...args],
      {
        cwd: directory.path,
        env: { ...process.env, GITHUB_OUTPUT: output },
        encoding: "utf8",
      },
    );
  const source = `
    const { test } = require(${JSON.stringify(require.resolve("@playwright/test"))});
    for (const count of [1000, 10000]) {
      const details = count === 10000 ? { tag: "@ci" } : {};
      test.describe(count + " items", () => {
        test("scroll", details, () => {});
        test("scroll (script profile)", () => {});
        test("resize", details, () => {});
      });
    }
    test("local", { tag: "@ci-local" }, () => {});
  `;
  writeFileSync(file, source);
  listTests("--reporter", reporter);
  const matrix = readFileSync(output, "utf8").trim();
  const tests = [
    "list.spec.js › 10000 items › scroll",
    "list.spec.js › 10000 items › resize",
  ].join("\n");
  expect(matrix).toMatch(/^include=/);
  expect(JSON.parse(matrix.slice("include=".length))).toEqual([
    { index: 1, title: "src", files: ["src/list.spec.js"], tests },
  ]);

  const list = join(directory.path, "test-list");
  writeFileSync(list, tests);
  const selected = listTests("--test-list", list);
  expect(selected).toContain("Total: 2 tests in 1 file");
  expect(selected).not.toContain("script profile");
  writeFileSync(file, source.replace('{ tag: "@ci" }', "{}"));
  expect(listTests("--test-list", list)).toBe(selected);
});

test("sorts jobs by file and disambiguates page workloads", () => {
  const matrix = getChromePerfMatrix([
    perfTest("tests/perfs/nav.chrome.perf.ts", ["load"], ["@ci"]),
    perfTest("tests/perfs/card.chrome.perf.ts", ["open"], ["@ci"]),
    perfTest("recipes/dialog/settings/chrome.perf.ts", ["open"], ["@ci"]),
  ]);
  expect(
    matrix.map(({ index, title, files }) => [index, title, files]),
  ).toEqual([
    [1, "settings", ["src/recipes/dialog/settings/chrome.perf.ts"]],
    [2, "perfs-card.chrome.perf", ["src/tests/perfs/card.chrome.perf.ts"]],
    [3, "perfs-nav.chrome.perf", ["src/tests/perfs/nav.chrome.perf.ts"]],
  ]);
});

test("packs files into balanced jobs when file count exceeds maxJobs", () => {
  const tests = [
    ...Array.from({ length: 5 }, (_, i) =>
      perfTest("sandbox/heavy/chrome.perf.ts", [`case ${i}`], ["@ci"]),
    ),
    ...Array.from({ length: 3 }, (_, i) =>
      perfTest("sandbox/medium/chrome.perf.ts", [`case ${i}`], ["@ci"]),
    ),
    ...Array.from({ length: 2 }, (_, i) =>
      perfTest("sandbox/small-a/chrome.perf.ts", [`case ${i}`], ["@ci"]),
    ),
    perfTest("sandbox/small-b/chrome.perf.ts", ["case 0"], ["@ci"]),
    perfTest("sandbox/small-c/chrome.perf.ts", ["case 0"], ["@ci"]),
  ];

  const matrix = getChromePerfMatrix(tests, { maxJobs: 3 });

  expect(matrix).toHaveLength(3);
  expect(matrix.map((job) => job.tests.split("\n").length)).toEqual([5, 4, 3]);
  expect(matrix[0]).toEqual({
    index: 1,
    title: "heavy",
    files: ["src/sandbox/heavy/chrome.perf.ts"],
    tests: Array.from(
      { length: 5 },
      (_, i) => `sandbox/heavy/chrome.perf.ts › case ${i}`,
    ).join("\n"),
  });
  expect(matrix[1]?.title).toBe("batch-2");
  expect(matrix[1]?.files).toEqual([
    "src/sandbox/medium/chrome.perf.ts",
    "src/sandbox/small-c/chrome.perf.ts",
  ]);
  expect(matrix[2]?.title).toBe("batch-3");
  expect(matrix[2]?.files).toEqual([
    "src/sandbox/small-a/chrome.perf.ts",
    "src/sandbox/small-b/chrome.perf.ts",
  ]);
});

test("filters packed test lists down to flagged confirmation files", () => {
  const testList = [
    "sandbox/alpha/chrome.perf.ts › react › open",
    "sandbox/alpha/chrome.perf.ts › react › close",
    "sandbox/beta/chrome.perf.ts › react › scroll",
    "sandbox/gamma/chrome.perf.ts › react › resize",
  ].join("\n");

  expect(
    filterChromePerfTestList(testList, ["src/sandbox/beta/chrome.perf.ts"]),
  ).toBe("sandbox/beta/chrome.perf.ts › react › scroll");

  expect(
    filterChromePerfTestList(testList, [
      "src/sandbox/alpha/chrome.perf.ts",
      "sandbox/gamma/chrome.perf.ts",
    ]),
  ).toBe(
    [
      "sandbox/alpha/chrome.perf.ts › react › open",
      "sandbox/alpha/chrome.perf.ts › react › close",
      "sandbox/gamma/chrome.perf.ts › react › resize",
    ].join("\n"),
  );

  expect(filterChromePerfTestList(testList, [])).toBe("");
  expect(() =>
    filterChromePerfTestList(testList, ["src/sandbox/missing/chrome.perf.ts"]),
  ).toThrow("No test-list entries matched confirmation files");
});

test("validates packed job manifests and catches file or round mismatches", () => {
  const expected: ChromePerfMatrixJob[] = [
    {
      index: 1,
      title: "batch-1",
      files: [
        "src/sandbox/alpha/chrome.perf.ts",
        "src/sandbox/beta/chrome.perf.ts",
      ],
      tests: "sandbox/alpha/chrome.perf.ts › open",
    },
  ];
  const validManifest = {
    file: "/tmp/rounds/job-1-manifest.json",
    data: {
      index: 1,
      title: "batch-1",
      files: [
        "src/sandbox/alpha/chrome.perf.ts",
        "src/sandbox/beta/chrome.perf.ts",
      ],
      status: "success",
      message: "",
      roundFiles: ["baseline-1-j1-worker0.json", "current-1-j1-worker0.json"],
    },
  };

  expect(
    validateChromePerfManifests(expected, [validManifest], () => true),
  ).toEqual([]);

  expect(
    validateChromePerfManifests(
      expected,
      [
        {
          ...validManifest,
          data: {
            ...validManifest.data,
            files: ["src/sandbox/alpha/chrome.perf.ts"],
          },
        },
      ],
      () => true,
    ),
  ).toEqual([
    'job 1 files mismatch: ["src/sandbox/alpha/chrome.perf.ts"] !== ["src/sandbox/alpha/chrome.perf.ts","src/sandbox/beta/chrome.perf.ts"]',
  ]);

  expect(
    validateChromePerfManifests(
      expected,
      [validManifest],
      (filePath) => !filePath.endsWith("current-1-j1-worker0.json"),
    ),
  ).toEqual(["missing round file for job batch-1: current-1-j1-worker0.json"]);

  expect(validateChromePerfManifests(expected, [], () => true)).toEqual([
    "no job manifests found.",
  ]);
});

test("omits files with only local tests", () => {
  const file = "sandbox/list/chrome.perf.ts";
  expect(getChromePerfMatrix([perfTest(file, ["scroll"])])).toEqual([]);
});

test("rejects a selected title that also names a local suite", () => {
  const file = "sandbox/menu/chrome.perf.ts";
  const tests = [
    perfTest(file, ["react", "open menu"], ["@ci"]),
    perfTest(file, ["react", "open menu", "script profile"]),
  ];
  expect(() => getChromePerfMatrix(tests)).toThrow("open menu");
});

test("rejects titles that Playwright would split into multiple parts", () => {
  const test = perfTest(
    "tests/perfs/nav.chrome.perf.ts",
    ["menu › submenu"],
    ["@ci"],
  );
  expect(() => getChromePerfMatrix([test])).toThrow("menu › submenu");
});

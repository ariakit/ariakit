import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { previewConfig } from "#app/lib/preview-config.ts";
import {
  desktopEngines,
  frameworks,
  getPlaywrightTestMatch,
  getVisualTag,
  getVisualTagProblem,
  getVitestFrameworkExclude,
  getVitestInclude,
  mobileEngines,
  parseTestFileName,
} from "./test-files.ts";

const srcDir = path.resolve(import.meta.dirname, "..");
const testsDir = path.join(srcDir, "tests");
const previewDirs = previewConfig.roots
  // A checkout without access has no Plus examples.
  .filter(
    (root) => !("plus" in root) || existsSync(path.join(srcDir, root.dir)),
  )
  .map(({ dir }) => path.join(srcDir, dir));

test.each([
  ["chrome.test.ts", { engineName: "chrome", engines: ["chrome"] }],
  [
    "layout.browser.test.ts",
    {
      topic: "layout",
      engineName: "browser",
      engines: ["chrome", "firefox", "safari"],
    },
  ],
  [
    "zoom.chrome-safari.test.ts",
    {
      topic: "zoom",
      engineName: "chrome-safari",
      engines: ["chrome", "safari"],
    },
  ],
  [
    "react.chrome.test.tsx",
    { framework: "react", engineName: "chrome", engines: ["chrome"] },
  ],
  [
    "layout.solid.browser.test.ts",
    {
      topic: "layout",
      framework: "solid",
      engineName: "browser",
      engines: ["chrome", "firefox", "safari"],
    },
  ],
])("parses the Vitest test file name %s", (fileName, expected) => {
  expect(parseTestFileName(fileName)).toEqual({ ...expected, runner: "test" });
});

test.each([
  ["chrome.e2e.ts", { engineName: "chrome", engines: ["chrome"] }],
  [
    "js-disabled.chrome.e2e.ts",
    { topic: "js-disabled", engineName: "chrome", engines: ["chrome"] },
  ],
  [
    "preview-cards.browser.e2e.ts",
    {
      topic: "preview-cards",
      engineName: "browser",
      engines: ["chrome", "firefox", "safari"],
    },
  ],
  ["mobile.e2e.ts", { engineName: "mobile", engines: ["ios", "android"] }],
  ["android.e2e.ts", { engineName: "android", engines: ["android"] }],
])("parses the Playwright test file name %s", (fileName, expected) => {
  expect(parseTestFileName(fileName)).toEqual({ ...expected, runner: "e2e" });
});

test.each([
  ["chrome.perf.ts", { engineName: "chrome", engines: ["chrome"] }],
  [
    "gallery-toc.chrome.perf.ts",
    { topic: "gallery-toc", engineName: "chrome", engines: ["chrome"] },
  ],
])("parses the perf test file name %s", (fileName, expected) => {
  expect(parseTestFileName(fileName)).toEqual({ ...expected, runner: "perf" });
});

test.each([
  ["test.ts", "must end with one of"],
  ["test-chrome.ts", "must end with one of"],
  ["perf-chrome.ts", "must end with one of"],
  ["layout.test.ts", "must select engines"],
  ["react.test.tsx", "must select engines"],
  ["firefox-chrome.test.ts", "must select engines"],
  ["chrome-firefox-safari.test.ts", "must select engines"],
  ["browser.chrome.test.ts", 'topic "browser" is a reserved word'],
  ["chrome-firefox.safari.test.ts", 'topic "chrome-firefox" is a reserved'],
  ["e2e.chrome.e2e.ts", 'topic "e2e" is a reserved word'],
  ["layout.page.chrome.test.ts", "must not contain dots"],
  ["Layout.chrome.test.ts", "must be in kebab case"],
  ["react.chrome.e2e.ts", "Only Vitest tests can select a framework"],
  ["mobile.test.ts", ".test.ts files can't run in ios, android"],
  ["browser.perf.ts", ".perf.ts files can't run in firefox, safari"],
])("rejects the test file name %s", (fileName, message) => {
  expect(() => parseTestFileName(fileName)).toThrow(message);
});

test("matches Playwright test files by the engines in their names", () => {
  const chrome = getPlaywrightTestMatch("chrome", "e2e");
  expect(chrome.test("/app/src/sandbox/a/chrome.e2e.ts")).toBe(true);
  expect(chrome.test("/app/src/sandbox/a/browser.e2e.ts")).toBe(true);
  expect(chrome.test("/app/src/tests/a.chrome-safari.e2e.ts")).toBe(true);
  expect(chrome.test("/app/src/sandbox/a/firefox.e2e.ts")).toBe(false);
  expect(chrome.test("/app/src/sandbox/a/mobile.e2e.ts")).toBe(false);
  expect(chrome.test("/app/src/sandbox/a/chrome.test.ts")).toBe(false);
  expect(chrome.test("/app/src/sandbox/a/chrome.perf.ts")).toBe(false);
  // A topic made of engine words does not select engines.
  const ios = getPlaywrightTestMatch("ios", "e2e");
  expect(ios.test("/app/src/tests/mobile-menu.chrome.e2e.ts")).toBe(false);
  expect(ios.test("/app/src/tests/menu.mobile.e2e.ts")).toBe(true);
  const perf = getPlaywrightTestMatch("chrome", "perf");
  expect(perf.test("/app/src/tests/perfs/a.chrome.perf.ts")).toBe(true);
  expect(perf.test("/app/src/sandbox/a/chrome.e2e.ts")).toBe(false);
});

// path.matchesGlob reads the braces and wildcards of these globs as Vitest does.
test.each([
  ["chrome.test.ts", "react", "chrome", true],
  ["chrome.test.ts", "solid", "chrome", true],
  ["chrome.test.ts", "react", "firefox", false],
  ["browser.test.ts", "solid", "safari", true],
  ["layout.chrome-firefox.test.ts", "react", "firefox", true],
  ["layout.chrome-firefox.test.ts", "react", "safari", false],
  ["react.chrome.test.tsx", "react", "chrome", true],
  ["react.chrome.test.tsx", "solid", "chrome", false],
  ["layout.solid.browser.test.ts", "react", "firefox", false],
  ["layout.solid.browser.test.ts", "solid", "firefox", true],
  ["reactive.chrome.test.ts", "solid", "chrome", true],
  ["chrome.e2e.ts", "react", "chrome", false],
] as const)(
  "collects %s in the %s %s Vitest project: %s",
  (fileName, framework, engine, collected) => {
    const dir = "app/src/sandbox/example";
    const file = `${dir}/${fileName}`;
    const include = `${dir}/${getVitestInclude(engine)}`;
    const exclude = `${dir}/${getVitestFrameworkExclude(framework)}`;
    const included = path.matchesGlob(file, include);
    const excluded = path.matchesGlob(file, exclude);
    expect(included && !excluded).toBe(collected);
  },
);

/** Returns the absolute paths of the files in a folder and its subfolders. */
function listFiles(dir: string) {
  return readdirSync(dir, { recursive: true, encoding: "utf8" })
    .map((file) => path.join(dir, file))
    .filter((file) => /\.tsx?$/.test(file));
}

// The old Playwright names, such as test-chrome.ts, test-style-chrome.ts,
// test-chrome-js-disabled.ts, and perf-chrome.ts. Other test- and perf-
// modules, such as perf-items.ts, are not tests.
const engineWords = [...desktopEngines, ...mobileEngines, "browser", "mobile"];
const oldPlaywrightName = new RegExp(
  `^(test|perf)-([a-z0-9-]*-)?(${engineWords.join("|")})(-[a-z0-9-]*)?\\.tsx?$`,
);

// The current runner suffixes, the old test.ts, and the old Playwright names.
// Helpers, such as browser.test-helper.ts, are not tests.
function looksLikeTest(fileName: string) {
  if (/\.(test|e2e)-helper\.tsx?$/.test(fileName)) return false;
  if (/^test\.tsx?$/.test(fileName)) return true;
  if (oldPlaywrightName.test(fileName)) return true;
  return /\.(test|e2e|perf)\.tsx?$/.test(fileName);
}

function getPreviewTestProblem(file: string) {
  const fileName = path.basename(file);
  const name = parseTestFileName(fileName);
  if (name.runner !== "test") return;
  if (!name.engines.length) return;
  const dir = path.dirname(file);
  const entryFrameworks = name.framework ? [name.framework] : frameworks;
  const hasEntry = entryFrameworks.some((framework) =>
    existsSync(path.join(dir, `index.${framework}.tsx`)),
  );
  if (hasEntry) return;
  const entries = entryFrameworks.map((item) => `index.${item}.tsx`);
  return `No project collects it without ${entries.join(" or ")}`;
}

function getAppTestProblem(file: string) {
  const fileName = path.basename(file);
  if (/\.e2e-helper\.tsx?$/.test(fileName)) return;
  const name = parseTestFileName(fileName);
  if (name.runner !== "test") return;
  return "Only preview folders can have Vitest browser tests";
}

test("names every preview and app test file with its runner and engines", () => {
  const problems: string[] = [];
  const check = (
    file: string,
    getProblem: (file: string) => string | undefined,
  ) => {
    try {
      const problem = getProblem(file);
      if (!problem) return;
      problems.push(`${path.relative(srcDir, file)}: ${problem}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      problems.push(`${path.relative(srcDir, file)}: ${message}`);
    }
  };
  for (const dir of previewDirs) {
    for (const file of listFiles(dir)) {
      if (!looksLikeTest(path.basename(file))) continue;
      check(file, getPreviewTestProblem);
    }
  }
  // Every file in app/src/tests is a Playwright test or one of its helpers.
  for (const file of listFiles(testsDir)) {
    check(file, getAppTestProblem);
  }
  expect(problems).toEqual([]);
});

test("selects every visual test in Chrome and only tagged tests elsewhere", () => {
  const title = "cards @visual @visual-safari";
  expect(title).toMatch(new RegExp(getVisualTag("chrome")));
  expect(title).toMatch(new RegExp(getVisualTag("safari")));
  expect(title).not.toMatch(new RegExp(getVisualTag("firefox")));
});

// A wrong tag in the workflow would drop tests from CI with no error.
test.each(desktopEngines)("uses the visual tag of %s in app.yml", (engine) => {
  const workflow = readFileSync(
    path.resolve(srcDir, "../../.github/workflows/app.yml"),
    "utf8",
  );
  // Each item of a matrix starts with a dash.
  const jobs = workflow
    .split(/^ +- /m)
    .filter((item) => new RegExp(`^ *project: ${engine}\\b`, "m").test(item));
  const tag = getVisualTag(engine);
  const captures = jobs.filter((job) => job.includes(`grep: "${tag}"\n`));
  const tests = jobs.filter((job) => job.includes(`skip: "${tag}"\n`));
  expect(captures).toHaveLength(1);
  expect(tests.length).toBeGreaterThan(0);
  expect(captures.length + tests.length).toBe(jobs.length);
});

test.each([
  ["chrome.e2e.ts", "page"],
  ["browser.e2e.ts", "page @visual"],
  ["browser.e2e.ts", "page @visual @visual-firefox @visual-safari"],
  ["safari.e2e.ts", "page @visual @visual-safari"],
])("accepts the visual tags in %s: %s", (fileName, title) => {
  expect(getVisualTagProblem(fileName, title)).toBeUndefined();
});

test.each([
  ["browser.e2e.ts", "page @visual-safari", "needs @visual before"],
  ["chrome.e2e.ts", "page @visual @visual-safari", "doesn't run there"],
  ["browser.e2e.ts", "page @visual @visual-webkit", "doesn't run there"],
  ["browser.e2e.ts", "page @visual @visual_safari", "doesn't run there"],
  ["safari.e2e.ts", "page @visual", "needs one of: @visual-safari"],
])("rejects the visual tags in %s: %s", (fileName, title, message) => {
  expect(getVisualTagProblem(fileName, title)).toContain(message);
});

test("gives every visual test a tag that a visual job selects", () => {
  const problems: string[] = [];
  let visualTitles = 0;
  const files = [...previewDirs, testsDir].flatMap((dir) => listFiles(dir));
  for (const file of files) {
    if (!file.endsWith(".e2e.ts")) continue;
    const source = readFileSync(file, "utf8");
    // The tags are in strings that fit on one line.
    for (const [, title = ""] of source.matchAll(
      /["`]([^"`\n]*@visual[^"`\n]*)["`]/g,
    )) {
      visualTitles += 1;
      const problem = getVisualTagProblem(path.basename(file), title);
      if (!problem) continue;
      problems.push(`${path.relative(srcDir, file)}: ${problem}`);
    }
  }
  expect(visualTitles).toBeGreaterThan(0);
  expect(problems).toEqual([]);
});

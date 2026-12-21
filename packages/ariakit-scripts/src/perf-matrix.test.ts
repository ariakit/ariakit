import { execFileSync } from "node:child_process";
import { mkdtempDisposableSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { getChromePerfMatrix } from "./perf-matrix.ts";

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
    { index: 1, title: "src", file: "src/list.spec.js", tests },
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
  expect(matrix.map(({ index, title }) => [index, title])).toEqual([
    [1, "settings"],
    [2, "perfs-card.chrome.perf"],
    [3, "perfs-nav.chrome.perf"],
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

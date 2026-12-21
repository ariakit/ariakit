import { spawnSync } from "node:child_process";
import { expect, test } from "vitest";

// Use a real child process because the reporter exits Vitest. Corking stderr
// keeps the last writes pending until the next turn of the event loop.
function runStalledBrowser(drain: boolean) {
  const source = `
    import { mock } from "node:test";
    import config from "./vitest.config.ts";

    const reporter = config.test.reporters.find((item) => item.onTestRunStart);
    const project = { name: "react-chrome" };
    const failed = {
      state: () => "failed",
      errors: () => [{ message: "Failed to collect the file" }],
      children: {
        allSuites: () => [{
          fullName: "menu",
          errors: () => [{ message: "Failed to set up the suite", stack: "" }],
        }],
        allTests: () => [{
          fullName: "opens the menu",
          result: () => ({
            state: "failed",
            errors: [{ message: "Missing menu", stack: "open@menu.ts:10:5" }],
          }),
        }],
      },
    };

    mock.timers.enable({ apis: ["setTimeout"] });
    reporter.onTestRunStart([
      { pool: "browser", project, moduleId: "failed.ts", testModule: failed },
      { pool: "browser", project, moduleId: "stalled.ts" },
    ]);
    process.stderr.cork();
    if (${drain}) {
      setImmediate(() => process.stderr.uncork());
    }
    mock.timers.tick(180_000);
    if (!${drain}) {
      mock.timers.tick(5_000);
      process.exit(2);
    }
  `;
  const result = spawnSync(
    process.execPath,
    ["--input-type=module", "-e", source],
    {
      cwd: import.meta.dirname,
      env: { ...process.env, GITHUB_ACTIONS: "true" },
      encoding: "utf8",
      timeout: 5000,
    },
  );
  expect(result.error).toBeUndefined();
  expect(result.status).toBe(1);
  return result.stderr;
}

test("flushes unfinished files and earlier failures before exiting", () => {
  const output = runStalledBrowser(true);
  expect(output).toContain("Unfinished [react-chrome] stalled.ts");
  expect(output).not.toContain("Unfinished [react-chrome] failed.ts");
  expect(output).toContain("Failed to collect the file");
  expect.soft(output).toContain("Failed to set up the suite");
  expect(output).toContain("opens the menu");
  expect(output).toContain("Missing menu");
  expect(output).toContain("open@menu.ts:10:5");
});

test("still exits when stderr cannot drain", () => {
  runStalledBrowser(false);
});

import { appendFileSync } from "node:fs";
import path from "node:path";
import type {
  FullConfig,
  Reporter,
  Suite,
  TestCase,
  TestError,
} from "@playwright/test/reporter";

function getTitle(file: string) {
  const parts = file.split("/");
  const sandboxIndex = parts.indexOf("sandbox");
  if (sandboxIndex >= 0) {
    const sandboxName = parts.at(sandboxIndex + 1);
    if (sandboxName) return sandboxName;
  }
  return path.basename(path.dirname(file));
}

export function getChromePerfMatrix(
  tests: Pick<TestCase, "tags" | "titlePath">[],
) {
  const lists = new Map<string, string[]>();
  // Playwright's --test-list accepts paths relative to testDir, without the
  // root and project names. Line numbers can differ across revisions.
  const paths = tests.map((test) => test.titlePath().slice(2));
  for (const [index, test] of tests.entries()) {
    if (!test.tags.includes("@ci")) continue;
    const parts = paths[index] ?? [];
    const file = parts[0];
    const entry = parts.join(" › ");
    // Playwright trims and splits list entries, then matches path prefixes. A
    // test with the same name as a suite would also select its children.
    const matchesSuite = paths.some(
      (other) =>
        other.length > parts.length &&
        parts.every((part, i) => part === other[i]),
    );
    if (
      !file ||
      matchesSuite ||
      parts.some((part) => /[›\r\n]|^\s|\s$/.test(part))
    ) {
      throw new Error(`Ambiguous Playwright test list entry: ${entry}`);
    }
    const filePath = `src/${file}`;
    const list = lists.get(filePath) ?? [];
    list.push(entry);
    lists.set(filePath, list);
  }

  const jobs = [...lists].map(([file, tests]) => ({
    file,
    title: getTitle(file),
    tests: tests.join("\n"),
  }));
  jobs.sort((a, b) => a.file.localeCompare(b.file));
  const byTitle = Map.groupBy(jobs, (job) => job.title);
  return jobs.map(({ file, title, tests }, index) => {
    const unique = byTitle.get(title)?.length === 1;
    return {
      index: index + 1,
      file,
      title: unique ? title : `${title}-${path.parse(file).name}`,
      tests,
    };
  });
}

// Collect tags after Playwright expands parameterized tests and suite tags.
export default class PerfMatrixReporter implements Reporter {
  onBegin(_config: FullConfig, suite: Suite) {
    let include: string;
    try {
      include = JSON.stringify(getChromePerfMatrix(suite.allTests()));
    } catch (error) {
      // Playwright exits silently when a list reporter throws in onBegin.
      console.error(error);
      throw error;
    }
    console.log(`Chrome perf matrix: ${include}`);
    const output = process.env.GITHUB_OUTPUT;
    if (output) {
      appendFileSync(output, `include=${include}\n`);
    }
  }

  onError(error: TestError) {
    console.error(error.stack ?? error.message);
  }
}

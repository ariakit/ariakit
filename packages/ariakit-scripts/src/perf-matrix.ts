import { appendFileSync, existsSync } from "node:fs";
import path from "node:path";
import type {
  FullConfig,
  Reporter,
  Suite,
  TestCase,
  TestError,
} from "@playwright/test/reporter";

// Pack @ci Chrome perf files into a bounded number of balanced runners so perf
// runs do not saturate the 60-job account concurrency cap while staying faster
// than the overall CI critical path.
export const CHROME_PERF_MAX_JOBS = 8;

export interface ChromePerfMatrixJob {
  index: number;
  title: string;
  files: string[];
  tests: string;
}

export interface GetChromePerfMatrixOptions {
  maxJobs?: number;
}

export interface ChromePerfManifest {
  index?: unknown;
  title?: unknown;
  files?: unknown;
  status?: unknown;
  message?: unknown;
  roundFiles?: unknown;
}

export interface ChromePerfManifestEntry {
  file: string;
  data: ChromePerfManifest;
}

interface FilePerfJob {
  file: string;
  title: string;
  tests: string[];
}

function getTitle(file: string) {
  const parts = file.split("/");
  const sandboxIndex = parts.indexOf("sandbox");
  if (sandboxIndex >= 0) {
    const sandboxName = parts.at(sandboxIndex + 1);
    if (sandboxName) return sandboxName;
  }
  return path.basename(path.dirname(file));
}

function normalizePerfFilePath(file: string) {
  return file
    .trim()
    .replaceAll("\\", "/")
    .replace(/^\.\/+/, "")
    .replace(/^src\//, "");
}

function packFileJobs(fileJobs: FilePerfJob[], maxJobs: number) {
  if (fileJobs.length <= maxJobs) {
    return fileJobs.map((job, index) => ({
      index: index + 1,
      title: job.title,
      files: [job.file],
      tests: job.tests.join("\n"),
    }));
  }

  // Longest-processing-time-first packing by @ci test count balances work
  // across runners deterministically without relying on historical timings.
  const sorted = [...fileJobs].sort(
    (a, b) => b.tests.length - a.tests.length || a.file.localeCompare(b.file),
  );
  const buckets = Array.from({ length: maxJobs }, () => ({
    items: [] as FilePerfJob[],
    testCount: 0,
  }));

  for (const job of sorted) {
    let target = buckets[0];
    for (const bucket of buckets) {
      if (!target) {
        target = bucket;
        continue;
      }
      if (bucket.testCount < target.testCount) {
        target = bucket;
        continue;
      }
      if (
        bucket.testCount === target.testCount &&
        bucket.items.length < target.items.length
      ) {
        target = bucket;
      }
    }
    if (!target) continue;
    target.items.push(job);
    target.testCount += job.tests.length;
  }

  for (const bucket of buckets) {
    bucket.items.sort((a, b) => a.file.localeCompare(b.file));
  }
  buckets.sort((a, b) => {
    const aFirst = a.items[0]?.file ?? "";
    const bFirst = b.items[0]?.file ?? "";
    return b.testCount - a.testCount || aFirst.localeCompare(bFirst);
  });

  return buckets
    .filter((bucket) => bucket.items.length > 0)
    .map((bucket, index) => {
      const jobIndex = index + 1;
      const single = bucket.items.length === 1 ? bucket.items[0] : undefined;
      return {
        index: jobIndex,
        title: single ? single.title : `batch-${jobIndex}`,
        files: bucket.items.map((item) => item.file),
        tests: bucket.items.flatMap((item) => item.tests).join("\n"),
      };
    });
}

export function getChromePerfMatrix(
  tests: Pick<TestCase, "tags" | "titlePath">[],
  options: GetChromePerfMatrixOptions = {},
): ChromePerfMatrixJob[] {
  const maxJobs = options.maxJobs ?? CHROME_PERF_MAX_JOBS;
  if (!Number.isInteger(maxJobs) || maxJobs < 1) {
    throw new Error(`Invalid Chrome perf maxJobs: ${String(maxJobs)}`);
  }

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

  const jobs = [...lists].map(([file, fileTests]) => ({
    file,
    title: getTitle(file),
    tests: fileTests,
  }));
  jobs.sort((a, b) => a.file.localeCompare(b.file));
  const byTitle = Map.groupBy(jobs, (job) => job.title);
  const disambiguatedJobs: FilePerfJob[] = jobs.map(
    ({ file, title, tests: fileTests }) => {
      const unique = byTitle.get(title)?.length === 1;
      return {
        file,
        title: unique ? title : `${title}-${path.parse(file).name}`,
        tests: fileTests,
      };
    },
  );

  return packFileJobs(disambiguatedJobs, maxJobs);
}

/**
 * Filters a packed Chrome perf job's Playwright `--test-list` down to only the
 * files flagged in `confirmation-files.txt` so clean files in the same runner
 * do not rerun during confirmation rounds.
 */
export function filterChromePerfTestList(
  testList: string,
  confirmationFiles: readonly string[],
) {
  const flaggedFiles = new Set(
    confirmationFiles.map(normalizePerfFilePath).filter(Boolean),
  );
  if (flaggedFiles.size === 0) return "";
  const lines = testList
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const matched = lines.filter((line) => {
    const separatorIndex = line.indexOf(" › ");
    const file = separatorIndex >= 0 ? line.slice(0, separatorIndex) : line;
    return flaggedFiles.has(normalizePerfFilePath(file));
  });
  if (matched.length === 0) {
    throw new Error(
      `No test-list entries matched confirmation files: ${[...flaggedFiles].join(", ")}`,
    );
  }
  return matched.join("\n");
}

function areStringArraysEqual(
  actual: unknown,
  expected: readonly string[],
): boolean {
  if (!Array.isArray(actual)) return false;
  if (actual.length !== expected.length) return false;
  return expected.every((item, index) => actual[index] === item);
}

export function validateChromePerfManifests(
  expectedJobs: readonly ChromePerfMatrixJob[],
  manifests: readonly ChromePerfManifestEntry[],
  fileExists: (filePath: string) => boolean = existsSync,
): string[] {
  if (manifests.length === 0) {
    return ["no job manifests found."];
  }
  const issues: string[] = [];
  const expectedByIndex = new Map<number, ChromePerfMatrixJob>();
  for (const job of expectedJobs) {
    if (!Number.isInteger(job.index) || job.index < 1) {
      issues.push(`invalid expected job index: ${String(job.index)}`);
      continue;
    }
    if (expectedByIndex.has(job.index)) {
      issues.push(`duplicate expected job index: ${job.index}`);
    }
    expectedByIndex.set(job.index, job);
  }

  const byIndex = new Map<number, ChromePerfManifest>();
  for (const { data: manifest, file } of manifests) {
    const index = manifest.index;
    const filesLabel = Array.isArray(manifest.files)
      ? manifest.files.join(", ")
      : "";
    const label =
      (typeof manifest.title === "string" && manifest.title) ||
      filesLabel ||
      `job ${String(index)}`;
    if (typeof index !== "number" || !Number.isInteger(index) || index < 1) {
      issues.push(`invalid job manifest index: ${String(index)}`);
      continue;
    }
    if (byIndex.has(index)) {
      issues.push(`duplicate job manifest: ${index}`);
    }
    byIndex.set(index, manifest);
    const expected = expectedByIndex.get(index);
    if (!expected) {
      issues.push(`unexpected job manifest: ${index}`);
    } else {
      if (!areStringArraysEqual(manifest.files, expected.files)) {
        issues.push(
          `job ${index} files mismatch: ${JSON.stringify(manifest.files)} !== ${JSON.stringify(expected.files)}`,
        );
      }
      if (manifest.title !== expected.title) {
        issues.push(
          `job ${index} title mismatch: ${String(manifest.title)} !== ${expected.title}`,
        );
      }
    }
    if (manifest.status !== "success" && manifest.status !== "skipped") {
      const message =
        typeof manifest.message === "string" && manifest.message
          ? ` (${manifest.message})`
          : "";
      issues.push(`failed job: ${label}${message}`);
    }
    if (manifest.status === "success") {
      const roundFiles = Array.isArray(manifest.roundFiles)
        ? manifest.roundFiles
        : [];
      if (roundFiles.length === 0) {
        issues.push(`missing round file list for job: ${label}`);
      }
      const seenRoundFiles = new Set<string>();
      for (const roundFile of roundFiles) {
        if (typeof roundFile !== "string" || roundFile.includes("/")) {
          issues.push(
            `invalid round file for job ${label}: ${String(roundFile)}`,
          );
          continue;
        }
        if (seenRoundFiles.has(roundFile)) {
          issues.push(`duplicate round file for job ${label}: ${roundFile}`);
        }
        seenRoundFiles.add(roundFile);
        const roundPath = path.join(path.dirname(file), roundFile);
        if (!fileExists(roundPath)) {
          issues.push(`missing round file for job ${label}: ${roundFile}`);
        }
      }
    }
  }

  const missing: number[] = [];
  for (const index of expectedByIndex.keys()) {
    if (!byIndex.has(index)) {
      missing.push(index);
    }
  }
  if (missing.length > 0) {
    issues.push(`missing job manifest(s): ${missing.join(", ")}`);
  }
  return issues;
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

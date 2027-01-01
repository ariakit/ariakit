// Sums the time of Playwright API calls by title and call site.
import type {
  Reporter,
  TestCase,
  TestResult,
  TestStep,
} from "@playwright/test/reporter";
export default class implements Reporter {
  sums = new Map<string, [number, number]>();
  tests = 0;
  total = 0;
  failed = 0;
  onStepEnd(_t: TestCase, _r: TestResult, s: TestStep) {
    if (
      s.category !== "pw:api" &&
      s.category !== "expect" &&
      s.category !== "hook" &&
      s.category !== "fixture"
    )
      return;
    const title = s.title
      .replace(/["'(].*$/, "")
      .replace(/\d+/g, "#")
      .trim();
    const at = s.location
      ? `${s.location.file.split("/").slice(-1)[0]}:${s.location.line}`
      : "";
    const key = `${s.category} ${title} ${at}`;
    const e = this.sums.get(key) ?? [0, 0];
    e[0] += s.duration;
    e[1]++;
    this.sums.set(key, e);
  }
  onTestEnd(_t: TestCase, r: TestResult) {
    this.tests++;
    this.total += r.duration;
    if (r.status !== "passed" && r.status !== "skipped") this.failed++;
  }
  onEnd() {
    console.log(
      `DIAG steps: tests=${this.tests} failed-attempts=${this.failed} worker-seconds=${(this.total / 1000).toFixed(0)}`,
    );
    for (const [k, [ms, n]] of [...this.sums]
      .sort((a, b) => b[1][0] - a[1][0])
      .slice(0, 22))
      console.log(
        `DIAG   ${(ms / 1000).toFixed(1)}s n=${n} avg=${(ms / n).toFixed(0)}ms ${k}`,
      );
  }
}

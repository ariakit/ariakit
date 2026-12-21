import { relative } from "node:path";
import type { Reporter, SerializedError, TestSpecification } from "vitest/node";

// Firefox can report an empty stack or just the frames.
function formatError({ message, stack }: SerializedError) {
  if (!stack) return message;
  if (stack.includes(message)) return stack;
  return `${message}\n${stack}`;
}

function failStalledRun(specs: readonly TestSpecification[]) {
  const lines = ["Vitest reported no progress for 3 minutes."];
  for (const spec of specs) {
    const module = spec.testModule;
    const state = module?.state();
    if (state === "passed") continue;
    if (state === "skipped") continue;
    const file = `[${spec.project.name}] ${relative(process.cwd(), spec.moduleId)}`;
    if (state !== "failed") {
      lines.push(`Unfinished ${file} (${state ?? "not loaded"})`);
    }

    // The usual failure summary runs only after every file finishes.
    if (!module) continue;
    for (const error of module.errors()) {
      lines.push(file, formatError(error));
    }
    for (const suite of module.children.allSuites()) {
      for (const error of suite.errors()) {
        lines.push(`${file} > ${suite.fullName}`, formatError(error));
      }
    }
    for (const test of module.children.allTests("failed")) {
      for (const error of test.result().errors ?? []) {
        lines.push(`${file} > ${test.fullName}`, formatError(error));
      }
    }
  }
  // Vitest's graceful cancellation waits for the stalled file. Give the runner
  // up to a second to drain its pipe before forcing the exit.
  const exit = () => process.exit(1);
  setTimeout(exit, 1000);
  process.stderr.write(`${lines.join("\n")}\n`, exit);
}

// A browser can stop reporting a file before its test timeout even starts.
// Check progress from Node, outside the browser.
// https://github.com/vitest-dev/vitest/issues/11243
export function browserStallReporter(): Reporter {
  let timer: NodeJS.Timeout | undefined;
  const progress = () => {
    timer?.refresh();
  };
  return {
    onTestRunStart(specs) {
      if (!specs.some((spec) => spec.pool === "browser")) return;
      // The longest browser test has a 90s timeout. Each retry runs the preview
      // setup hook again, so it gets a fresh interval too.
      timer = setTimeout(() => failStalledRun(specs), 3 * 60_000).unref();
    },
    onHookStart: progress,
    onTestCaseResult: progress,
    onTestModuleEnd: progress,
    onTestRunEnd() {
      clearTimeout(timer);
      timer = undefined;
    },
  };
}

import { query } from "@ariakit/test/playwright";
import { invariant } from "@ariakit/utils";
import type { Page } from "@playwright/test";
import { flushFrames, gotoAndHydrate } from "./preview.ts";

export interface StylePageHelpers {
  page: Page;
  q: ReturnType<typeof query>;
}

/**
 * Runs an action while Chrome traces style work and returns the largest number
 * of elements that one style recalculation updated. Chromium only.
 */
export async function largestStyleRecalculation(
  page: Page,
  action: () => Promise<void>,
) {
  const counts = await traceStyleRecalculations(page, action);
  return Math.max(0, ...counts);
}

/**
 * Runs an action while Chrome traces style work and returns the total number of
 * elements that its style recalculations updated, on all frames. Chromium only.
 */
export async function totalStyleRecalculation(
  page: Page,
  action: () => Promise<void>,
) {
  const counts = await traceStyleRecalculations(page, action);
  return counts.reduce((total, count) => total + count, 0);
}

async function traceStyleRecalculations(
  page: Page,
  action: () => Promise<void>,
) {
  const session = await page.context().newCDPSession(page);
  const counts: number[] = [];
  session.on("Tracing.dataCollected", ({ value }) => {
    for (const event of value) {
      if (event.name !== "UpdateLayoutTree") continue;
      const args: unknown = event.args;
      if (!args || typeof args !== "object") continue;
      if (!("elementCount" in args)) continue;
      const count = args.elementCount;
      if (typeof count !== "number") continue;
      counts.push(count);
    }
  });
  try {
    await session.send("Tracing.start", {
      categories: "devtools.timeline",
      transferMode: "ReportEvents",
    });
    await action();
    // Style invalidation is applied on the next rendering frame. The second
    // frame ensures that the trace includes it before recording stops.
    await flushFrames(page);
    const complete = new Promise<void>((resolve) => {
      session.once("Tracing.tracingComplete", () => resolve());
    });
    await session.send("Tracing.end");
    await complete;
    return counts;
  } finally {
    await session.detach();
  }
}

/**
 * Returns the custom property names in the stylesheets and inline styles of the
 * page. Runs in the browser.
 */
function readCustomPropertyNames() {
  const texts: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    for (const rule of Array.from(sheet.cssRules)) {
      texts.push(rule.cssText);
    }
  }
  for (const element of Array.from(document.querySelectorAll("[style]"))) {
    if (!(element instanceof HTMLElement)) continue;
    texts.push(element.style.cssText);
  }
  const names = new Set<string>();
  for (const text of texts) {
    for (const [name] of text.matchAll(/--[\w-]+/g)) {
      names.add(name);
    }
  }
  return Array.from(names);
}

/**
 * Creates the custom property names before the page loads its stylesheets. Runs
 * in the browser as an init script.
 */
function createCustomPropertyNames(names: string[]) {
  const style = document.createElement("div").style;
  for (const name of names) {
    style.setProperty(name, "0");
  }
  // Keeps the names in memory for the life of the page.
  Object.assign(window, { customPropertyNames: style });
}

// TODO: Measure only once when the Chromium bug is fixed. The bug restyles the
// whole content on some page loads, depending on where custom property names
// land in memory. An Ariakit regression shows on every load, so a test measures
// again in a new renderer process (a reload keeps the process) that creates
// every name before the stylesheets load. Which creation order avoids the bug
// depends on the stylesheet, so each new process tries another order.
// https://github.com/ariakit/ariakit/issues/8350
// https://github.com/ariakit/ariakit/issues/8084
// https://issues.chromium.org/issues/577199085
/**
 * Runs a style measurement on the test page and returns its result. When
 * `passes` rejects the result, measures again on new page loads that avoid a
 * Chromium bug, and returns the first result that passes or the last one. The
 * measurement runs its own setup, because each new page starts from the preview
 * URL. Chromium only.
 */
export async function measureOnPageLoads<T>(
  page: Page,
  passes: (result: T) => boolean,
  measure: (helpers: StylePageHelpers) => Promise<T>,
) {
  let result = await measure({ page, q: query(page) });
  if (passes(result)) return result;
  const browser = page.context().browser();
  invariant(browser, "The test page must belong to a browser");
  const names = await page.evaluate(readCustomPropertyNames);
  const orders = [names, [...names].reverse(), [...names].sort()];
  for (const order of orders) {
    // Inside a test, Playwright applies the project and test.use() context
    // options to every new context, so it matches the test page.
    await using context = await browser.newContext();
    await context.addInitScript(createCustomPropertyNames, order);
    const freshPage = await context.newPage();
    await gotoAndHydrate(freshPage, page.url());
    // Awaits before `context` is disposed at the end of the iteration.
    result = await measure({ page: freshPage, q: query(freshPage) });
    if (passes(result)) return result;
  }
  return result;
}

import type { Page } from "@playwright/test";
import { traceTimeline } from "./trace.ts";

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
  const events = await traceTimeline(page, action);
  const counts: number[] = [];
  for (const event of events) {
    if (event.name !== "UpdateLayoutTree") continue;
    const { args } = event;
    if (!args || typeof args !== "object") continue;
    if (!("elementCount" in args)) continue;
    const count = args.elementCount;
    if (typeof count !== "number") continue;
    counts.push(count);
  }
  return counts;
}

/**
 * Whether the scrollbars of the system take room. They do on Linux and Windows,
 * and on macOS only when the system always shows them. Headless Chrome hides
 * them without `ignoreDefaultArgs: ["--hide-scrollbars"]`.
 */
export function scrollbarsTakeRoom(page: Page) {
  return page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.cssText = "position: fixed; width: 50px; overflow: scroll";
    document.body.append(probe);
    const width = probe.offsetWidth - probe.clientWidth;
    probe.remove();
    return width > 0;
  });
}

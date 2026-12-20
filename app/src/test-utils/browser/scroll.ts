import { expect, onTestFinished } from "vitest";
import type { Locator } from "vitest/browser";
import { flushFrames } from "../browser.ts";

export async function expectVerticallyCentered(
  scrollport: Locator,
  item: Locator,
) {
  await expect
    .poll(() => {
      const port = scrollport.element().getBoundingClientRect();
      const box = item.element().getBoundingClientRect();
      return box.y + box.height / 2 - (port.y + port.height / 2);
    })
    .toBeCloseTo(0, 0);
}

export async function expectInScrollport(listbox: Locator, item: Locator) {
  await expect
    .poll(() => {
      const element = listbox.element();
      const top = element.getBoundingClientRect().top + element.clientTop;
      const bottom = top + element.clientHeight;
      const box = item.element().getBoundingClientRect();
      return Math.max(top - box.top, box.bottom - bottom);
    })
    .toBeLessThanOrEqual(0);
}

// A scroll and restore in the same task leave the final offsets unchanged, but
// can still flash an overlay scrollbar.
export async function recordScrollEvents() {
  const events: string[] = [];
  const record = (event: Event) => {
    const { target } = event;
    events.push(target instanceof Element ? target.tagName : "document");
  };
  // Drop scroll events still pending from setup.
  await flushFrames();
  document.addEventListener("scroll", record, true);
  onTestFinished(() => document.removeEventListener("scroll", record, true));
  return {
    events: async () => {
      // The browser dispatches pending scroll events on the next frame.
      await flushFrames();
      return events.slice();
    },
  };
}

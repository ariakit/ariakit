import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { recordScrollEvents } from "#app/test-utils/browser/scroll.ts";

/**
 * Focuses without letting the browser scroll the element into view, so the only
 * page movement a test can observe is the one the composite performs.
 */
function focusWithoutScrolling(locator: Locator) {
  locator.element().focus({ preventScroll: true });
}

// https://github.com/ariakit/ariakit/issues/6986
test("scrolls the page to present the active item of an inline composite", async () => {
  const composite = page.getByRole("listbox", { name: "Actions" });
  const item = page.getByRole("option", { name: "Item 30" });

  // Focus starts outside so focusing the composite fires a focus event.
  page.getByRole("button", { name: "Outside" }).element().focus();
  window.scrollTo({ top: 0 });
  await expect.element(item).not.toBeInViewport();

  focusWithoutScrolling(composite);

  // Virtual focus keeps DOM focus on the composite element, but the item marked
  // as the presentation target still has to be brought into view, and there is
  // no scrollport here other than the page.
  await expect.element(composite).toHaveFocus();
  await expect.element(item).toHaveAttribute("data-active-item");
  await expect.element(item).toBeInViewport();
  expect(window.scrollY).toBeGreaterThan(0);
});

// https://github.com/ariakit/ariakit/issues/6986
test("scrolls the page while navigating an inline composite", async () => {
  const composite = page.getByRole("listbox", { name: "Actions" });
  const last = page.getByRole("option", { name: "Item 30" });
  const first = page.getByRole("option", { name: "Item 1" });

  // Start from the active item already in view, so this covers navigation
  // rather than the presentation that happens when focus arrives.
  page.getByRole("button", { name: "Outside" }).element().focus();
  last.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  focusWithoutScrolling(composite);
  await expect.element(composite).toHaveFocus();
  await expect.element(first).not.toBeInViewport();

  await userEvent.keyboard("{Home}");

  await expect.element(first).toHaveAttribute("data-active-item");
  await expect.element(first).toBeInViewport();
});

// `move(null)` targets the composite element, but an unfocusable one never
// receives focus, so scrolling to it moves the page for nothing. That is the
// movement this change replaces rather than emulates.
test("does not scroll to a composite that cannot take focus", async () => {
  const trigger = page.getByRole("button", {
    name: "Move to unfocusable composite",
  });
  // The neighbouring composite presents its marked item on mount, which leaves
  // the page scrolled. Reset first so this test measures only its own
  // interaction.
  window.scrollTo({ top: 0 });
  await expect.poll(() => window.scrollY).toBe(0);
  // The trigger sits above the fold and the composite well below it, so the
  // harness never has to scroll to click, and any movement is the library's.
  await expect.element(trigger).toBeInViewport({ ratio: 1 });
  await expect
    .element(page.getByRole("listbox", { name: "Unfocusable actions" }))
    .not.toBeInViewport();
  const scroll = await recordScrollEvents();

  await trigger.click();

  // There is no positive state for a scroll that never happened, so wait
  // through the checkpoint where it would have landed before asserting.
  await flushFrames();
  expect(window.scrollY).toBe(0);
  expect(await scroll.events()).not.toContain("document");
});

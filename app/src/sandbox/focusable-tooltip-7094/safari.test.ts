import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

// https://github.com/ariakit/ariakit/issues/7094
test("Option+Tab focuses the anchor as keyboard navigation", async () => {
  const anchor = page.getByRole("button", { name: "Bookmark" });

  // Safari moves focus with Option+Tab instead of Tab when the macOS keyboard
  // navigation setting is off. Clicking first is what makes the regression
  // observable: modality starts as keyboard until a pointer gesture drops it.
  await page
    .getByText("Click here, then press Option+Tab to focus the button.")
    .click();
  await userEvent.keyboard("{Alt>}{Tab}{/Alt}");

  await expect.element(anchor).toHaveFocus();
  await expect.element(anchor).toHaveAttribute("data-focus-visible", "true");
  await expect
    .element(page.getByRole("tooltip", { name: "Add to bookmarks" }))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/7094
test("clicking the anchor is still pointer navigation", async () => {
  const anchor = page.getByRole("button", { name: "Bookmark" });

  await anchor.click();
  await expect.element(anchor).toHaveFocus();
  // Focus visibility is applied from a queueBeforeEvent callback that falls
  // back to requestAnimationFrame, so the attribute would also be absent while
  // it is still pending. Cross those frames to prove it never arrives.
  await flushFrames();
  await expect.element(anchor).not.toHaveAttribute("data-focus-visible");
});

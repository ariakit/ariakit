import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

/**
 * Reopens the panel, puts DOM focus on a plain button inside it, then loads the
 * recent files entry. Registering that item is the store update that would wake
 * a presentation the dismissed panel left behind, and focus being inside the
 * panel again is what lets that presentation move focus.
 */
async function loadRecentFilesWithFocusInside() {
  await page.getByRole("button", { name: "Show shortcuts" }).click();
  const editShortcuts = page.getByRole("button", { name: "Edit shortcuts" });
  editShortcuts.element().focus();
  // Clicked through the DOM so the click doesn't move focus out of the panel.
  {
    const element = page
      .getByRole("button", { name: "Load recent files" })
      .element();
    if (element instanceof HTMLElement) element.click();
  }
  await expect
    .element(page.getByRole("button", { name: "Recent files" }))
    .toBeVisible();
  // An abandoned presentation has no positive state, so wait through the
  // checkpoint where the focus move would have landed. The item registers in a
  // passive effect, which React flushes in a later scheduler task.
  await flushFrames();
  return editShortcuts;
}

/**
 * Dismisses the panel the way that strands a presentation, then reopens it with
 * the recent files entry registered and active, the panel scrolled to the top,
 * and DOM focus outside the panel. That is the starting state for a
 * presentation that should still happen.
 */
async function reopenWithRecentFilesLoaded() {
  await page
    .getByRole("button", { name: "Focus and hide shortcuts synchronously" })
    .click();
  await page.getByRole("button", { name: "Show shortcuts" }).click();
  await page.getByRole("button", { name: "Load recent files" }).click();
  const panel = page.getByRole("toolbar", { name: "Shortcuts" });
  await expect
    .element(page.getByRole("button", { name: "Recent files" }))
    .toHaveAttribute("data-active-item");
  expect(panel.element().scrollTop).toBe(0);
  return panel;
}

test("keeps focus after the panel is hidden by the handler that focused it", async () => {
  await page.getByRole("button", { name: "Focus and hide shortcuts" }).click();

  const editShortcuts = await loadRecentFilesWithFocusInside();
  await expect.element(editShortcuts).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7024
test("keeps focus after the panel is hidden synchronously", async () => {
  await page
    .getByRole("button", { name: "Focus and hide shortcuts synchronously" })
    .click();

  const editShortcuts = await loadRecentFilesWithFocusInside();
  await expect.element(editShortcuts).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7024
test("keeps focus after tabbing into a panel that hides itself", async () => {
  const arm = page.getByRole("button", { name: "Hide shortcuts on focus" });
  await arm.click();
  await expect.element(arm).toHaveFocus();
  await userEvent.tab();
  await expect
    .element(page.getByRole("toolbar", { name: "Shortcuts" }))
    .not.toBeInTheDocument();

  const editShortcuts = await loadRecentFilesWithFocusInside();
  await expect.element(editShortcuts).toHaveFocus();
});

// Refusing to present after the panel goes away must not outlive the panel
// itself, so the two presentations a reopened panel schedules are pinned here:
// the one its own focus handler queues, and the one a programmatic move
// requests. The scroll is what discriminates, because the entry is already the
// active item before either action.
test("presents the active item when the reopened panel is focused", async () => {
  const panel = await reopenWithRecentFilesLoaded();

  panel.element().focus();

  await expect.poll(() => panel.element().scrollTop).toBeGreaterThan(0);
  await expect.element(panel).toHaveFocus();
});

test("presents the active item when a move targets the reopened panel", async () => {
  const panel = await reopenWithRecentFilesLoaded();

  await page.getByRole("button", { name: "Highlight recent files" }).click();

  await expect.poll(() => panel.element().scrollTop).toBeGreaterThan(0);
  await expect.element(panel).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7024
test("keeps focus after the panel is hidden in a later task", async () => {
  page.getByRole("toolbar", { name: "Shortcuts" }).element().focus();
  await page.getByRole("button", { name: "Hide shortcuts" }).click();

  const button = await loadRecentFilesWithFocusInside();
  await expect.element(button).toHaveFocus();
});

import { expect, test } from "vitest";
import { page, commands } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

// After a scroll, Playwright WebKit sends a mousemove whose screen position
// differs from its real moves, so the hover check already hides the tooltip
// there. Chrome and Firefox send no mousemove after a scroll.

// https://github.com/ariakit/ariakit/issues/4058
test("hides the tooltip when its anchor scrolls out of the panel", async () => {
  const tooltip = page.getByRole("tooltip", { name: "Add to bookmarks" });

  const anchor = page.getByRole("button", { name: "Bookmark" });
  // Ariakit resets hover intent on scroll, so the anchor must be in view before
  // the pointer moves to it.
  anchor.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await anchor.hover();
  await expect.element(tooltip).toBeVisible();

  await commands.wheel(0, 400);
  await expect.element(anchor).not.toBeInViewport();
  await expect.element(tooltip).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/4058
test("hides a hovercard when its anchor scrolls out of the panel", async () => {
  const dialog = page.getByRole("dialog", { name: "Ariakit" });

  const anchor = page.getByRole("link", { name: "@ariakit" });
  // Ariakit resets hover intent on scroll, so the anchor must be in view before
  // the pointer moves to it.
  anchor.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await anchor.hover();
  await expect.element(dialog).toBeVisible();

  await commands.wheel(0, 400);
  await expect.element(anchor).not.toBeInViewport();
  await expect.element(dialog).not.toBeInTheDocument();
});

test("keep a tooltip open when its anchor leaves the DOM", async () => {
  const anchor = page.getByRole("button", { name: "Dismiss" });
  // The accessible role query stops matching this tooltip once its anchor
  // leaves the DOM.
  const tooltip = page.getByCss("[role=tooltip]").filter({
    hasText: "Dismiss this notification",
  });
  anchor.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await anchor.hover();
  await expect.element(tooltip).toBeVisible();
  // The tooltip stays open until the pointer moves away.
  await anchor.click();
  await expect.element(page.getByText("Notification dismissed")).toBeVisible();
  await expect.element(tooltip).toHaveAttribute("data-open");
  // A page scroll runs a position update, where the removed anchor has an empty
  // rect.
  window.scrollBy(0, 10);
  // The scroll event and its position update run in the next frame, and a close
  // would render in the frame after it.
  await flushFrames();
  await expect.element(tooltip).toHaveAttribute("data-open");
});

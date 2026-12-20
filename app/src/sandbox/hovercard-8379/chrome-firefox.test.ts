import { expect, test } from "vitest";
import { page, commands } from "vitest/browser";
import { countAnimations } from "#app/test-utils/browser/ariakit-ui.ts";

// After a scroll, Playwright WebKit sends a mousemove whose screen position
// differs from its real moves, so it moves the mouse in the frame whether a
// scroll counts as hover or not. Chrome and Firefox send no mousemove after a
// scroll, so this test runs only there.

// The default hide timeout. Nothing shows a pending hide.
const hideTimeout = 500;

// https://github.com/ariakit/ariakit/issues/8379
test("keep the hovercard open when a frame inside it scrolls under the mouse", async () => {
  const card = page.getByRole("dialog", { name: "Button" });
  const preview = page.frameLocator(
    page.getByCss("iframe[title='Button preview']"),
  );
  await page.getByRole("link", { name: "Button" }).hover();
  await expect.element(card).toBeVisible();
  // The hovercard scales in when it opens, and Playwright scrolls the page
  // before it retries a hover on an element that moves. The mouse moves inside
  // the hovercard after it settles, so no page scroll interferes.
  await expect.poll(() => countAnimations(card)).toBe(0);
  await card.getByRole("heading", { name: "Button" }).hover();
  await preview.getByRole("button", { name: "Preview button" }).hover();
  await commands.wheel(0, 200);
  // The frame fires its scroll event before it updates what's in view.
  await expect
    .element(preview.getByRole("button", { name: "Preview button" }))
    .not.toBeInViewport();
  // A scroll that counted as hover outside the hovercard would hide it after
  // the hide timeout, which nothing shows while it's pending.
  await new Promise((resolve) => setTimeout(resolve, hideTimeout));
  await expect.element(card).toHaveAttribute("data-open");
});

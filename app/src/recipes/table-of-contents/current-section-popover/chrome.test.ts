import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

test("shows the current section in the popover button", async () => {
  const button = page.getByRole("button", { name: "On this page" });
  await expect.element(button).toBeVisible();
  // Put the heading where a link click would, at the scroll padding.
  page
    .getByRole("heading", { name: "Let it rest" })
    .element()
    .scrollIntoView({ block: "start" });
  const current = page.getByRole("button", { name: "Let it rest" });
  await expect.element(current).toBeVisible();
  await current.click();
  const nav = page.getByRole("navigation", { name: "On this page" });
  await expect
    .element(nav.getByRole("link", { name: "Let it rest" }))
    .toHaveAttribute("aria-current", "location");
  await nav.getByRole("link", { name: "Make the dough" }).click();
  await expect
    .element(page.getByRole("button", { name: "Make the dough" }))
    .toBeVisible();
});

test("shows the bar at once when the popover opens again", async () => {
  const nav = page.getByRole("navigation", { name: "On this page" });
  await page.getByRole("button", { name: "On this page" }).click();
  await expect.element(nav).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(nav).not.toBeInTheDocument();
  // The visible sections change while the popover is closed.
  page
    .getByRole("heading", { name: "Store the bread" })
    .element()
    .scrollIntoView({ block: "start" });
  await page.getByRole("button", { name: "Store the bread" }).click();
  await expect.element(nav).toBeVisible();
  // The rows resize as the popover shows, and the observer that measures them
  // sets the range before the next frames paint. No state marks that moment,
  // and a glide from the old range would still run for its 200ms after it.
  await flushFrames();
  // The bar glides on its pieces, inside the root.
  const animations = nav.element().getAnimations({ subtree: true }).length;
  expect(animations).toBe(0);
});

test("measures the rows at the full size of the open popover", async () => {
  const nav = page.getByRole("navigation", { name: "On this page" });
  await page.getByRole("button", { name: "On this page" }).click();
  await expect.element(nav).toBeVisible();
  // The popover opens from a smaller scale, which doesn't resize the rows. Once
  // it ends, each piece of the bar sits where its row is.
  await expect
    .poll(
      () =>
        page
          .getByRole("dialog", { name: "Table of contents" })
          .element()
          .getAnimations().length,
    )
    .toBe(0);
  const element = nav.element();
  const top = element.getBoundingClientRect().top + element.clientTop;
  const bars = element.querySelectorAll<HTMLElement>(".ui-toc-link-bar");
  const offsets = [...bars].map((bar) => {
    const piece = bar.style.getPropertyValue("--nav-bar-top");
    const offset = bar.getBoundingClientRect().top - top;
    return Math.abs(Number.parseFloat(piece) - offset);
  });
  expect(offsets).toHaveLength(6);
  for (const offset of offsets) {
    expect(offset).toBeLessThan(0.5);
  }
});

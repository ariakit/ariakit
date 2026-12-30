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

test("shows a clicked section near the end in the popover button", async () => {
  await page.getByRole("button", { name: "On this page" }).click();
  const nav = page.getByRole("navigation", { name: "On this page" });
  await nav.getByRole("link", { name: "Bake" }).click();
  // The section is too short to reach the top, and the last one is on screen
  // too.
  await expect
    .element(page.getByRole("heading", { name: "Store the bread" }))
    .toBeInViewport();
  await expect
    .element(page.getByRole("button", { name: "Bake" }))
    .toBeVisible();
  await expect
    .element(nav.getByRole("link", { name: "Bake" }))
    .toHaveAttribute("aria-current", "location");
});

test("shows the section of a clicked heading near the end", async () => {
  const link = page
    .getByRole("heading", { name: "Bake" })
    .getByRole("link", { name: "Bake" });
  // The second click doesn't change the hash.
  for (let i = 0; i < 2; i++) {
    window.scrollTo(0, 0);
    await expect
      .element(page.getByRole("button", { name: "On this page" }))
      .toBeVisible();
    await link.click();
    await expect
      .element(page.getByRole("heading", { name: "Store the bread" }))
      .toBeInViewport();
    await expect
      .element(page.getByRole("button", { name: "Bake" }))
      .toBeVisible();
  }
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
  const popover = page.getByRole("dialog", { name: "Table of contents" });
  // The popover opens from a smaller scale, which doesn't resize the rows. The
  // transition starts with data-enter, a few frames after the popover shows.
  await expect.element(popover).toHaveAttribute("data-enter");
  await expect.poll(() => popover.element().getAnimations().length).toBe(0);
  const element = nav.element();
  const bars = element.querySelectorAll<HTMLElement>(".ui-toc-link-bar");
  expect(bars).toHaveLength(6);
  // Once the transition ends, the pieces are measured again, and each one sits
  // where its row is.
  await expect
    .poll(() => {
      const top = element.getBoundingClientRect().top + element.clientTop;
      const offsets = [...bars].map((bar) => {
        const piece = bar.style.getPropertyValue("--nav-bar-top");
        const offset = bar.getBoundingClientRect().top - top;
        return Math.abs(Number.parseFloat(piece) - offset);
      });
      return Math.max(...offsets);
    })
    .toBeLessThan(0.5);
});

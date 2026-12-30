import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { expectTocBarStill } from "#app/test-utils/browser/toc.ts";

// Returns the names of the links whose rows the bar covers but whose headings
// start below the scroll viewport, and how many rows the bar covers.
function getHiddenBarLinks(dialog: Locator) {
  const element = dialog.element();
  const nav = element.querySelector("nav");
  const viewport = element.firstElementChild;
  if (!nav) return null;
  if (!viewport) return null;
  const bottom = viewport.getBoundingClientRect().bottom;
  let covered = 0;
  const hidden: string[] = [];
  for (const link of nav.querySelectorAll("a")) {
    const bar = link.querySelector<HTMLElement>(".ui-toc-link-bar");
    if (!bar) continue;
    // Each bar piece holds the range that glides on it.
    const style = getComputedStyle(bar);
    const start = Number.parseFloat(style.getPropertyValue("--nav-bar-start"));
    const end = Number.parseFloat(style.getPropertyValue("--nav-bar-end"));
    const top = Number.parseFloat(bar.style.getPropertyValue("--nav-bar-top"));
    if (Math.min(end, top + bar.offsetHeight) - Math.max(start, top) <= 1) {
      continue;
    }
    covered++;
    const heading = document.getElementById(link.hash.slice(1));
    if (heading && heading.getBoundingClientRect().top >= bottom) {
      hidden.push(link.textContent ?? "");
    }
  }
  return { covered, hidden };
}

// Returns the distance from the bottom of the scroll viewport to the first
// heading that starts below it.
function getFirstHeadingOffsetBelow(dialog: Locator) {
  const element = dialog.element();
  const bottom = element.firstElementChild?.getBoundingClientRect().bottom ?? 0;
  for (const heading of element.querySelectorAll("h2")) {
    const offset = heading.getBoundingClientRect().top - bottom;
    if (offset >= 0) return offset;
  }
  throw new Error("Missing a heading below the scroll viewport");
}

test("follows the scroll container of the dialog", async () => {
  await page.getByRole("button", { name: "Read the terms" }).click();
  const dialog = page.getByRole("dialog", { name: "Terms of service" });
  const nav = dialog.getByRole("navigation", { name: "Sections" });
  await nav.getByRole("link", { name: "Payments" }).click();
  await expect
    .element(nav.getByRole("link", { name: "Payments" }))
    .toHaveAttribute("aria-current", "location");
  // The last section is too short to reach the top. At the end of the scroll
  // container, the activation line has slid down past it.
  dialog
    .getByRole("heading", { name: "Changes to these terms" })
    .element()
    .scrollIntoView({ block: "start" });
  await expect
    .element(nav.getByRole("link", { name: "Changes to these terms" }))
    .toHaveAttribute("aria-current", "location");
});

test("covers only the sections on screen once the dialog opens", async () => {
  const width = 1100;
  const height = 620;
  await page.viewport(width, height);
  const button = page.getByRole("button", { name: "Read the terms" });
  const dialog = page.getByRole("dialog", { name: "Terms of service" });
  await button.click();
  await expect.poll(() => dialog.element().getAnimations().length).toBe(0);
  // Resize the window so a heading starts 4px below the scroll viewport, with
  // any font. The dialog opens from a smaller scale, which moves the heading up
  // into the viewport until the animation ends.
  const offset = getFirstHeadingOffsetBelow(dialog);
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await page.viewport(width, Math.round(height + offset - 4));
  await button.click();
  await expect.poll(() => dialog.element().getAnimations().length).toBe(0);
  // The bar glides to its new range after the dialog animation ends.
  await expectTocBarStill(dialog.getByRole("navigation", { name: "Sections" }));
  const rows = getHiddenBarLinks(dialog);
  expect(rows?.covered).toBeGreaterThan(0);
  expect(rows?.hidden).toEqual([]);
});

test("keeps the label below the header at the end of the terms", async () => {
  await page.getByRole("button", { name: "Read the terms" }).click();
  const dialog = page.getByRole("dialog", { name: "Terms of service" });
  const nav = dialog.getByRole("navigation", { name: "Sections" });
  const label = nav.getByText("Sections");
  dialog
    .getByRole("heading", { name: "Changes to these terms" })
    .element()
    .scrollIntoView({ block: "start", behavior: "instant" });
  await expect
    .element(nav.getByRole("link", { name: "Changes to these terms" }))
    .toHaveAttribute("aria-current", "location");
  // The sidebar fits the scroll viewport of the dialog, so the end of the terms
  // doesn't push it up under the sticky header.
  const header = dialog
    .getByRole("heading", { name: "Terms of service" })
    .element()
    .closest("header")
    ?.getBoundingClientRect().bottom;
  const top = label.element().getBoundingClientRect().top;
  expect(top).toBeGreaterThanOrEqual(header ?? Number.NaN);
});

test("opens without resize loop errors", async ({ onTestFinished }) => {
  // ResizeObserver reports a loop to the window without a console message.
  const errors: string[] = [];
  const onError = (event: ErrorEvent) => errors.push(event.message);
  window.addEventListener("error", onError);
  onTestFinished(() => window.removeEventListener("error", onError));
  // The table of contents of the closed dialog finds its scroll container when
  // the dialog opens, and observes the new content then.
  await page.getByRole("button", { name: "Read the terms" }).click();
  const nav = page
    .getByRole("dialog", { name: "Terms of service" })
    .getByRole("navigation", { name: "Sections" });
  await expect.element(nav).toBeVisible();
  // Resize observers report a loop in the frame after a change, and no state
  // marks that frame.
  await flushFrames();
  await page.viewport(900, 600);
  // The same frame boundary, after the window resizes.
  await flushFrames();
  expect(errors).toEqual([]);
});

test("outlines the terms below the dialog title", async () => {
  await page.getByRole("button", { name: "Read the terms" }).click();
  const dialog = page.getByRole("dialog", { name: "Terms of service" });
  await expect
    .element(
      dialog.getByRole("heading", { name: "Terms of service", level: 1 }),
    )
    .toBeVisible();
  await expect
    .element(dialog.getByRole("heading", { name: "Accounts", level: 2 }))
    .toBeVisible();
});

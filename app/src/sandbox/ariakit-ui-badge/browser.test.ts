import { expect, test } from "vitest";
import { page } from "vitest/browser";
import {
  getBadgeHeight,
  getCapsOffset,
} from "#app/test-utils/browser/ariakit-ui.ts";

// Each engine rounds the half-leading of a line box its own way, so the label
// text centers only once its box is trimmed to the capitals.
// https://github.com/ariakit/ariakit/issues/7592
test("centers the label text in the badge", async () => {
  const label = page
    .getByRole("article", { name: "Default" })
    .getByText("Draft");
  await expect.element(label).toBeVisible();
  expect(getCapsOffset(label)).toBeCloseTo(0, 1);
});

test("centers plain text and numbers like a label", async () => {
  const box = page.getByRole("article", { name: "Plain text children" });
  for (const text of ["Text", "0", "3 new"]) {
    const label = box.getByText(text);
    await expect.element(label).toBeVisible();
    expect(getCapsOffset(label)).toBeCloseTo(0, 1);
  }
});

// A label with overflow: hidden is a scroll container, which Firefox does not
// trim, so the padding that gives back the trimmed room would make the badge
// taller.
// https://github.com/ariakit/ariakit/issues/7592
test("centers a truncated label at the height of one line", async () => {
  const label = page
    .getByRole("article", { name: "Truncated label" })
    .getByText("Waiting for review from the design team");
  const draft = page
    .getByRole("article", { name: "Default" })
    .getByText("Draft");
  await expect.element(label).toBeVisible();
  expect(getCapsOffset(label)).toBeCloseTo(0, 1);
  expect(getBadgeHeight(label)).toBe(getBadgeHeight(draft));
});

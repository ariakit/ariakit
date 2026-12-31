import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getBox, hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";
import { testClipboard } from "#app/test-utils/browser/clipboard.ts";

testClipboard(
  "shows the feedback in the label and keeps the width",
  async ({ clipboard }) => {
    const copy = page.getByRole("button", { name: "Copy link" });
    await expect.element(copy.getByText("Copy link")).toBeVisible();
    await expect.element(copy.getByText("Copied")).not.toBeVisible();
    const before = getBox(copy);
    await copy.click();
    // The feedback names the button while it shows.
    const copied = page.getByRole("button", { name: "Copied" });
    const label = copied.getByText("Copy link");
    const feedback = copied.getByText("Copied");
    await expect.element(feedback).toBeVisible();
    await expect.element(label).not.toBeVisible();
    const after = getBox(copied);
    expect(after.width).toBe(before.width);
    // Both texts render at all times, so the width above stays the same even
    // without the grid. Only boxes in the same place prove that they share a
    // cell. The hidden text sits a bit lower, for the transition.
    const feedbackBox = getBox(feedback);
    const labelBox = getBox(label);
    expect(feedbackBox.x).toBe(labelBox.x);
    expect(feedbackBox.width).toBe(labelBox.width);
    const rowOffset = Math.abs(feedbackBox.y - labelBox.y);
    expect(rowOffset).toBeLessThan(feedbackBox.height / 2);
    const text = await clipboard.readText();
    expect(text).toBe("https://ariakit.com/invite/7f3k2");
    await expect.element(copy, { timeout: 4000 }).toBeVisible();
  },
);

testClipboard(
  "reports the copy on a short label with a longer name",
  async () => {
    const copy = page.getByRole("button", { name: "Copy URL" });
    await expect.element(copy).toBeVisible();
    await copy.click();
    await expect
      .element(page.getByRole("button", { name: "Copied" }))
      .toBeVisible();
    await expect.element(copy).toHaveLength(0);
  },
);

test("doesn't show a tooltip", async () => {
  const copy = page.getByRole("button", { name: "Copy link" });
  // Ariakit resets hover intent on scroll, so the button must be in view before
  // the pointer moves over it.
  await hoverOver(copy);
  // A tooltip would show after its hover delay of 500ms, and no state tracks
  // that delay while the tooltip stays absent.
  await new Promise((resolve) => setTimeout(resolve, 600));
  await expect.element(page.getByRole("tooltip")).toHaveLength(0);
});

import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";
import { trackFirstFrameProgress } from "#app/test-utils/browser/popover.ts";

test("resets the filters and closes", async () => {
  const disclosure = page.getByRole("button", { name: "Filter tasks" });
  await disclosure.click();
  const dialog = page.getByRole("dialog", { name: "Filters" });
  const status = dialog.getByRole("group", { name: "Status" });
  await status.getByRole("checkbox", { name: "Mine" }).click();
  await expect
    .element(status.getByRole("checkbox", { name: "Mine" }))
    .toBeChecked();
  await dialog.getByRole("button", { name: "Reset" }).click();
  await expect
    .element(status.getByRole("checkbox", { name: "Mine" }))
    .not.toBeChecked();
  await expect
    .element(status.getByRole("checkbox", { name: "Any" }))
    .toBeChecked();
  await dialog.getByRole("button", { name: "Show 24 tasks" }).click();
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(disclosure).toHaveFocus();
});

// The sheet sits at the end edge and fills the height, inside its 8px insets.
test("fills the height of the window at its end edge", async () => {
  await page.getByRole("button", { name: "Filter tasks" }).click();
  const dialog = page.getByRole("dialog", { name: "Filters" });
  await expect.element(dialog).toBeVisible();
  await expect
    .poll(() => {
      const box = getBox(dialog);
      return [
        Math.round(box.y),
        Math.round(window.innerHeight - box.bottom),
        Math.round(window.innerWidth - box.right),
      ];
    })
    .toEqual([8, 8, 8]);
});

// The sheet travels its whole width. With a slow start, it feels late, and with
// a third of the way in the first frame, it seems to jump.
test("starts to slide fast without a jump", async () => {
  const dialog = page.getByRole("dialog", { name: "Filters" });
  const [openProgress] = await Promise.all([
    trackFirstFrameProgress(),
    page.getByRole("button", { name: "Filter tasks" }).click(),
  ]);
  expect(openProgress).toBeGreaterThan(0.15);
  expect(openProgress).toBeLessThan(0.3);
  await expect.element(dialog).toHaveAttribute("data-enter");
  await expect.poll(() => dialog.element().getAnimations().length).toBe(0);
  const [closeProgress] = await Promise.all([
    trackFirstFrameProgress(),
    userEvent.keyboard("{Escape}"),
  ]);
  expect(closeProgress).toBeGreaterThan(0.15);
  expect(closeProgress).toBeLessThan(0.3);
});

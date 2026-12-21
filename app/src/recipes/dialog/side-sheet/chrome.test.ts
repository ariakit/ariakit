import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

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

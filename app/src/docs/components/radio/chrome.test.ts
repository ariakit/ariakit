import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("moves focus and selection between calendar views", async () => {
  const group = page.getByRole("radiogroup", { name: "Default calendar view" });
  const week = group.getByRole("radio", { name: "Week" });
  const month = group.getByRole("radio", { name: "Month" });
  await userEvent.tab();
  await expect.element(week).toHaveFocus();
  await expect.element(week).toBeChecked();

  await userEvent.keyboard("{ArrowDown}");
  await expect.element(month).toHaveFocus();
  await expect.element(month).toBeChecked();
  await expect.element(week).not.toBeChecked();
});

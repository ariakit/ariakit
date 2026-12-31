import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("toggles one calendar option without changing the other", async () => {
  const group = page.getByRole("group", { name: "Show on calendar" });
  const weekends = group.getByRole("checkbox", { name: "Weekends" });
  const declined = group.getByRole("checkbox", { name: "Declined events" });
  await expect.element(weekends).toBeChecked();
  await expect.element(declined).not.toBeChecked();

  await userEvent.tab();
  await expect.element(weekends).toHaveFocus();
  await userEvent.tab();
  await expect.element(declined).toHaveFocus();
  await userEvent.keyboard(" ");
  await expect.element(declined).toBeChecked();
  await expect.element(weekends).toBeChecked();

  await page.getByText("Weekends").click();
  await expect.element(declined).toBeChecked();
  await expect.element(weekends).not.toBeChecked();
  await expect.element(weekends).toHaveProperty("value", "on");
});

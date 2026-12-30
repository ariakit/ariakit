import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("shows the reason when the keyboard reaches the tab", async () => {
  await page.getByRole("tab", { name: "Members" }).click();
  await userEvent.keyboard("{ArrowLeft}");
  const tab = page.getByRole("tab", { name: "Audit log" });
  await expect.element(tab).toHaveFocus();
  await expect.element(tab).toHaveAttribute("aria-selected", "false");
  await expect.element(page.getByRole("tooltip")).toBeVisible();
  await expect
    .element(tab)
    .toHaveAccessibleDescription("Audit log is part of the Business plan.");
  await expect
    .element(page.getByRole("tabpanel", { name: "Members" }))
    .toBeVisible();
});

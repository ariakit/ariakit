import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("arrow right in tab list moves to next tab, not to radio items", async () => {
  await page.getByRole("tab", { name: "Preferences" }).click();
  await expect
    .element(page.getByRole("tab", { name: "Preferences" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("tab", { name: "Account" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("tab", { name: "Preferences" }))
    .toHaveFocus();
});

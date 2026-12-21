import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("renders and independently opens sixty menu stores", async () => {
  const buttons = page.getByRole("button", { name: "Menu" });
  await expect.element(buttons).toHaveLength(60);
  await buttons.last().click();
  await expect.element(page.getByRole("menu")).toBeVisible();
  await expect.element(page.getByRole("menuitem", { name: "A" })).toBeVisible();
});

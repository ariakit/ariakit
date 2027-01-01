import { expect, test } from "vitest";
import { page } from "vitest/browser";

const all = page.getByRole("checkbox", { name: "All fruits" });
const apple = page.getByRole("checkbox", { name: "Apple" });
const orange = page.getByRole("checkbox", { name: "Orange" });
const mango = page.getByRole("checkbox", { name: "Mango" });

test("checks and clears all the fruits", async () => {
  await expect.element(all).toBePartiallyChecked();
  await all.click();
  await expect.element(all).toBeChecked();
  await expect.element(apple).toBeChecked();
  await expect.element(orange).toBeChecked();
  await expect.element(mango).toBeChecked();
  await all.click();
  await expect.element(all).not.toBeChecked();
  await expect.element(all).not.toBePartiallyChecked();
  await expect.element(apple).not.toBeChecked();
  await expect.element(orange).not.toBeChecked();
  await expect.element(mango).not.toBeChecked();
});

test("follows the fruits", async () => {
  await orange.click();
  await expect.element(all).toBePartiallyChecked();
  await mango.click();
  await expect.element(all).toBeChecked();
  await apple.click();
  await expect.element(all).toBePartiallyChecked();
});

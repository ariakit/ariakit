import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("names the group and keeps the value of each checkbox", async () => {
  const group = page.getByRole("group", { name: "Your favorite fruits" });
  const apple = group.getByRole("checkbox", { name: "Apple" });
  const orange = group.getByRole("checkbox", { name: "Orange" });
  const mango = group.getByRole("checkbox", { name: "Mango" });
  await expect.element(apple).toBeChecked();
  await mango.click();
  await expect.element(mango).toBeChecked();
  await expect.element(apple).toBeChecked();
  await expect.element(orange).not.toBeChecked();
  await apple.click();
  await expect.element(apple).not.toBeChecked();
  await expect.element(mango).toBeChecked();
});

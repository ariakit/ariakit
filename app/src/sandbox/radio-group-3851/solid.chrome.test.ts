import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/3851
test("enabling the group restores native and custom radios", async () => {
  const orange = page.getByRole("radio", { name: "Orange" });
  const banana = page.getByRole("radio", { name: "Banana" });
  await page.getByRole("button", { name: "Enable fruit selection" }).click();
  await expect.element(banana).not.toHaveAttribute("aria-disabled");
  await expect.element(orange).toBeEnabled();
  await orange.click();
  await expect.element(orange).toBeChecked();
});

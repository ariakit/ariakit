import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/9063
test("shows all items when a list makes its right-to-left popup wider", async () => {
  await page.getByRole("combobox", { name: "Size" }).click();
  const sizes = page.getByRole("option");
  await expect.element(sizes).toHaveLength(2);
  await page.getByRole("button", { name: "Show all 6 sizes" }).click();
  await expect.element(sizes).toHaveLength(6);
  // The renderer always keeps the last item, so check the one before it.
  await expect
    .element(page.getByRole("option", { name: "XL", exact: true }))
    .toBeInViewport();
});

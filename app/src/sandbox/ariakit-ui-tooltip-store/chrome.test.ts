import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("shows a store's open tooltip when its text arrives", async () => {
  await expect.element(page.getByRole("tooltip")).toHaveLength(0);
  await page.getByRole("button", { name: "Save" }).click();
  await expect
    .element(page.getByRole("tooltip", { name: "Saved a minute ago" }))
    .toBeVisible();
});

for (const name of ["No text", "With text"]) {
  test(`opens the dialog of a disclosure anchor: ${name}`, async () => {
    await page.getByRole("button", { name }).click();
    await expect
      .element(page.getByRole("dialog", { name: `${name} dialog` }))
      .toBeVisible();
  });
}

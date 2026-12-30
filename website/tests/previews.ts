import { expect, test } from "@playwright/test";

for (const pageName of ["separator", "separator__solid"]) {
  test(`renders and styles the ${pageName} preview`, async ({ page }) => {
    await page.goto(`/previews/${pageName}`);
    const separator = page.getByRole("separator");
    await expect(separator).toHaveAttribute("aria-orientation", "horizontal");
    await expect(separator).toHaveCSS("border-top-width", "1px");
  });
}

test("the Solid disclosure preview responds to clicks", async ({ page }) => {
  await page.goto("/previews/disclosure__solid");
  const disclosure = page.getByRole("button", { name: "What are vegetables?" });
  await expect(disclosure).toHaveAttribute("aria-expanded", "false");
  await disclosure.click();
  await expect(disclosure).toHaveAttribute("aria-expanded", "true");
});

for (const pageName of ["collection", "collection__solid"]) {
  test(`registers items in the ${pageName} preview`, async ({ page }) => {
    await page.goto(`/previews/${pageName}`);
    await expect(page.getByText("Items count: 3")).toBeVisible();
  });
}

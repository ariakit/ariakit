import { expect, test } from "@playwright/test";

test("links the React playground to a standalone Solid example", async ({
  page,
}) => {
  await page.goto("/components/disclosure");
  await page
    .getByRole("link", { name: "View Solid 2 example" })
    .first()
    .click();
  await expect(page).toHaveURL(/\/examples\/disclosure__solid$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Disclosure (Solid 2)",
  );
  await expect(
    page.getByRole("link", { name: "Solid 2", exact: true }),
  ).toHaveAttribute("href", "/tags/solid-2");
  await expect(page.locator('main pre a[href^="/reference/"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Edit example" })).toHaveCount(
    0,
  );
});

test("scopes inline Solid dialog styles to the portal", async ({ page }) => {
  await page.goto("/examples/dialog__solid");
  await page.getByRole("button", { name: "Show modal" }).click();
  await expect(page.getByRole("dialog", { name: "Success" })).toHaveCSS(
    "position",
    "fixed",
  );
});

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

test("the Solid checkbox button updates its accessible name and state", async ({
  page,
}) => {
  await page.goto("/previews/checkbox-as-button__solid");
  const checkbox = page.getByRole("checkbox");
  await expect(checkbox).toHaveAccessibleName("Unchecked");
  await checkbox.press("Space");
  await expect(checkbox).toBeChecked();
  await expect(checkbox).toHaveAccessibleName("Checked");
});

test("the Solid custom checkbox keeps a native control", async ({ page }) => {
  await page.goto("/previews/checkbox-custom__solid");
  const checkbox = page.getByRole("checkbox", { name: "Ariakit" });
  await expect(checkbox).toBeChecked();
  await page.getByText("Ariakit", { exact: true }).click();
  await expect(checkbox).not.toBeChecked();
  await expect(page.locator("label.checkbox")).toHaveAttribute(
    "data-checked",
    "false",
  );
});

test("switching tabs updates the Solid picker and its search field", async ({
  page,
}) => {
  await page.goto("/previews/select-combobox-tab__solid");
  const picker = page.getByRole("combobox", {
    name: "Select with Combobox and Tab",
  });
  const icon = picker.locator("svg").first();
  await picker.click();
  const branch = await icon.innerHTML();
  await expect(
    page.getByPlaceholder("Find or create a branch..."),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Tags" }).click();
  await expect(page.getByPlaceholder("Find a tag...")).toBeVisible();
  expect(await icon.innerHTML()).not.toBe(branch);
});

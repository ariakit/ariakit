import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // https://github.com/ariakit/ariakit/issues/7632
  test("Escape closes only the Combobox popover in a Dialog", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Open order", exact: true }).click();
    await test
      .expect(page.getByRole("dialog", { name: "Order", exact: true }))
      .toBeVisible();
    await page.getByRole("combobox", { name: "Topping", exact: true }).focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await test
      .expect(page.getByRole("option", { name: "Apple", exact: true }))
      .toHaveAttribute("data-active-item");
    await page.keyboard.press("Escape");
    await test
      .expect(page.getByRole("listbox", { name: "Topping", exact: true }))
      .toBeHidden();
    await test
      .expect(page.getByRole("dialog", { name: "Order", exact: true }))
      .toBeVisible();
    await test
      .expect(page.getByRole("combobox", { name: "Topping", exact: true }))
      .toBeFocused();
    // The dialog is the topmost popup again, so the next Escape closes it.
    await page.keyboard.press("Escape");
    await test
      .expect(page.getByRole("dialog", { name: "Order", exact: true }))
      .toBeHidden();
    await test
      .expect(page.getByRole("button", { name: "Open order", exact: true }))
      .toBeFocused();
  });

  // https://github.com/ariakit/ariakit/issues/7632
  test("Escape closes only the Combobox popover in a Popover", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Filters", exact: true }).click();
    await test
      .expect(page.getByRole("dialog", { name: "Filters", exact: true }))
      .toBeVisible();
    await page.getByRole("combobox", { name: "Fruit", exact: true }).focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await test
      .expect(page.getByRole("option", { name: "Apple", exact: true }))
      .toHaveAttribute("data-active-item");
    await page.keyboard.press("Escape");
    await test
      .expect(page.getByRole("listbox", { name: "Fruit", exact: true }))
      .toBeHidden();
    await test
      .expect(page.getByRole("dialog", { name: "Filters", exact: true }))
      .toBeVisible();
    await test
      .expect(page.getByRole("combobox", { name: "Fruit", exact: true }))
      .toBeFocused();
    // The popover is the topmost popup again, so the next Escape closes it.
    await page.keyboard.press("Escape");
    await test
      .expect(page.getByRole("dialog", { name: "Filters", exact: true }))
      .toBeHidden();
    await test
      .expect(page.getByRole("button", { name: "Filters", exact: true }))
      .toBeFocused();
  });

  // https://github.com/ariakit/ariakit/issues/7646
  test("Escape closes only the Combobox popover next to an open Dialog", async ({
    page,
  }) => {
    await page
      .getByRole("button", { name: "Show notice", exact: true })
      .click();
    await test
      .expect(page.getByRole("dialog", { name: "Notice", exact: true }))
      .toBeVisible();
    await page.getByRole("combobox", { name: "Snack", exact: true }).focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await test
      .expect(page.getByRole("option", { name: "Apple", exact: true }))
      .toHaveAttribute("data-active-item");
    await page.keyboard.press("Escape");
    await test
      .expect(page.getByRole("listbox", { name: "Snack", exact: true }))
      .toBeHidden();
    await test
      .expect(page.getByRole("dialog", { name: "Notice", exact: true }))
      .toBeVisible();
    await test
      .expect(page.getByRole("combobox", { name: "Snack", exact: true }))
      .toBeFocused();
    // The dialog is the topmost popup again, so the next Escape closes it.
    await page.keyboard.press("Escape");
    await test
      .expect(page.getByRole("dialog", { name: "Notice", exact: true }))
      .toBeHidden();
  });

  // https://github.com/ariakit/ariakit/issues/7647
  test("Escape closes the Combobox popover that was in the DOM before a Dialog outside its tree opened", async ({
    page,
  }) => {
    await page
      .getByRole("button", { name: "Show notice", exact: true })
      .click();
    await test
      .expect(page.getByRole("dialog", { name: "Notice", exact: true }))
      .toBeVisible();
    await page.getByRole("combobox", { name: "Drink", exact: true }).focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await test
      .expect(page.getByRole("option", { name: "Apple", exact: true }))
      .toHaveAttribute("data-active-item");
    await page.keyboard.press("Escape");
    await test
      .expect(page.getByRole("listbox", { name: "Drink", exact: true }))
      .toBeHidden();
    await test
      .expect(page.getByRole("dialog", { name: "Notice", exact: true }))
      .toBeVisible();
    await test
      .expect(page.getByRole("combobox", { name: "Drink", exact: true }))
      .toBeFocused();
    // The dialog is the topmost popup again, so the next Escape closes it.
    await page.keyboard.press("Escape");
    await test
      .expect(page.getByRole("dialog", { name: "Notice", exact: true }))
      .toBeHidden();
  });
});

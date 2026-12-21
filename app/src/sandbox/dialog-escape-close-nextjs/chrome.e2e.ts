import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // https://github.com/ariakit/ariakit/issues/7632
  test("Escape closes only the Combobox popover in a Dialog", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Open order" }).click();
    await test
      .expect(page.getByRole("dialog", { name: "Order" }))
      .toBeVisible();
    await page.getByRole("combobox", { name: "Topping" }).focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await test
      .expect(page.getByRole("option", { name: "Apple" }))
      .toHaveAttribute("data-active-item");
    await page.keyboard.press("Escape");
    await test
      .expect(page.getByRole("listbox", { name: "Topping" }))
      .toBeHidden();
    await test
      .expect(page.getByRole("dialog", { name: "Order" }))
      .toBeVisible();
    await test
      .expect(page.getByRole("combobox", { name: "Topping" }))
      .toBeFocused();
    // The dialog is the topmost popup again, so the next Escape closes it.
    await page.keyboard.press("Escape");
    await test.expect(page.getByRole("dialog", { name: "Order" })).toBeHidden();
    await test
      .expect(page.getByRole("button", { name: "Open order" }))
      .toBeFocused();
  });

  // https://github.com/ariakit/ariakit/issues/7632
  test("Escape closes only the Combobox popover in a Popover", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Filters" }).click();
    await test
      .expect(page.getByRole("dialog", { name: "Filters" }))
      .toBeVisible();
    await page.getByRole("combobox", { name: "Fruit" }).focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await test
      .expect(page.getByRole("option", { name: "Apple" }))
      .toHaveAttribute("data-active-item");
    await page.keyboard.press("Escape");
    await test
      .expect(page.getByRole("listbox", { name: "Fruit" }))
      .toBeHidden();
    await test
      .expect(page.getByRole("dialog", { name: "Filters" }))
      .toBeVisible();
    await test
      .expect(page.getByRole("combobox", { name: "Fruit" }))
      .toBeFocused();
    // The popover is the topmost popup again, so the next Escape closes it.
    await page.keyboard.press("Escape");
    await test
      .expect(page.getByRole("dialog", { name: "Filters" }))
      .toBeHidden();
    await test
      .expect(page.getByRole("button", { name: "Filters" }))
      .toBeFocused();
  });

  // https://github.com/ariakit/ariakit/issues/7646
  test("Escape closes only the Combobox popover next to an open Dialog", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Show notice" }).click();
    await test
      .expect(page.getByRole("dialog", { name: "Notice" }))
      .toBeVisible();
    await page.getByRole("combobox", { name: "Snack" }).focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await test
      .expect(page.getByRole("option", { name: "Apple" }))
      .toHaveAttribute("data-active-item");
    await page.keyboard.press("Escape");
    await test
      .expect(page.getByRole("listbox", { name: "Snack" }))
      .toBeHidden();
    await test
      .expect(page.getByRole("dialog", { name: "Notice" }))
      .toBeVisible();
    await test
      .expect(page.getByRole("combobox", { name: "Snack" }))
      .toBeFocused();
    // The dialog is the topmost popup again, so the next Escape closes it.
    await page.keyboard.press("Escape");
    await test
      .expect(page.getByRole("dialog", { name: "Notice" }))
      .toBeHidden();
  });

  // https://github.com/ariakit/ariakit/issues/7647
  test("Escape closes the Combobox popover that was in the DOM before a Dialog outside its tree opened", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Show notice" }).click();
    await test
      .expect(page.getByRole("dialog", { name: "Notice" }))
      .toBeVisible();
    await page.getByRole("combobox", { name: "Drink" }).focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await test
      .expect(page.getByRole("option", { name: "Apple" }))
      .toHaveAttribute("data-active-item");
    await page.keyboard.press("Escape");
    await test
      .expect(page.getByRole("listbox", { name: "Drink" }))
      .toBeHidden();
    await test
      .expect(page.getByRole("dialog", { name: "Notice" }))
      .toBeVisible();
    await test
      .expect(page.getByRole("combobox", { name: "Drink" }))
      .toBeFocused();
    // The dialog is the topmost popup again, so the next Escape closes it.
    await page.keyboard.press("Escape");
    await test
      .expect(page.getByRole("dialog", { name: "Notice" }))
      .toBeHidden();
  });
});

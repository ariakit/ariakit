import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const cherry = page.getByRole("option", { name: "Cherry" });

// https://github.com/ariakit/ariakit/issues/6319
test("arrow key on the closed select does not freeze the page when all items after the active one have no value", async () => {
  await page.getByRole("combobox", { name: "Favorite fruit" }).click();
  await expect.element(cherry).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(cherry).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("combobox", { name: "Favorite fruit" }))
    .toHaveFocus();
  // On the buggy code, this key press freezes the page forever
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(cherry).toBeVisible();
  await expect.element(cherry).toHaveAttribute("data-active-item");
});

// https://github.com/ariakit/ariakit/issues/6319
test("arrow keys on the closed select skip the trailing item without value", async () => {
  const combobox = page.getByRole("combobox", { name: "Favorite color" });
  await combobox.click();
  await expect
    .element(page.getByRole("option", { name: "Green" }))
    .toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("option", { name: "Green" }))
    .not.toBeInTheDocument();
  await expect.element(combobox).toHaveFocus();
  await expect.element(combobox).toMatchTextContent("Green");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(combobox).toMatchTextContent("Blue");
  // The only item after Blue has no value, so this should be a no-op
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(combobox).toMatchTextContent("Blue");
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(combobox).toMatchTextContent("Green");
});

// https://github.com/ariakit/ariakit/issues/6319
test("arrow keys on the closed select with focusLoop wrap past the item without value", async () => {
  const combobox = page.getByRole("combobox", { name: "Favorite shape" });
  await combobox.click();
  await expect
    .element(page.getByRole("option", { name: "Triangle" }))
    .toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("option", { name: "Triangle" }))
    .not.toBeInTheDocument();
  await expect.element(combobox).toHaveFocus();
  await expect.element(combobox).toMatchTextContent("Triangle");
  // The item after Triangle has no value, so the wrap should skip it and land
  // on the first valued item
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(combobox).toMatchTextContent("Square");
});

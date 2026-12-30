import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/4767
test("keeps virtual focus on the select while moving through the items", async () => {
  const select = page.getByRole("combobox", { name: "Favorite fruit" });
  await select.click();
  const apple = page.getByRole("option", { name: "Apple" });
  await expect.element(select).toHaveFocus();
  await expect
    .element(select)
    .toHaveAttribute("aria-activedescendant", apple.element().id);

  await userEvent.keyboard("{ArrowDown}");
  const banana = page.getByRole("option", { name: "Banana" });
  await expect.element(select).toHaveFocus();
  await expect.element(banana).toHaveAttribute("data-active-item");
  await expect
    .element(select)
    .toHaveAttribute("aria-activedescendant", banana.element().id);
  await expect.element(banana).toHaveAttribute("data-focus-visible", "true");

  await userEvent.keyboard("{ArrowDown}");

  const orange = page.getByRole("option", { name: "Orange" });
  await expect.element(select).toHaveFocus();
  await expect
    .element(select)
    .toHaveAttribute("aria-activedescendant", orange.element().id);
  await expect.element(orange).toHaveAttribute("data-focus-visible", "true");
  await expect.element(apple).not.toHaveAttribute("data-focus-visible");
  await expect.element(banana).not.toHaveAttribute("data-focus-visible");
});

// https://github.com/ariakit/ariakit/issues/4767
test("focuses the selected item when opening in real-focus mode", async () => {
  const select = page.getByRole("combobox", { name: "Real focus fruit" });
  await select.click();
  const apple = page.getByRole("option", { name: "Apple" });
  await expect.element(apple).toHaveFocus();
  await expect.element(select).not.toHaveFocus();
  await expect.element(apple).toHaveAttribute("data-active-item");

  await userEvent.keyboard("{ArrowDown}");
  const banana = page.getByRole("option", { name: "Banana" });
  await expect.element(banana).toHaveFocus();
  await expect.element(banana).toHaveAttribute("data-active-item");
  await expect.element(banana).toHaveAttribute("data-focus-visible", "true");

  await userEvent.keyboard("{ArrowDown}");
  const orange = page.getByRole("option", { name: "Orange" });
  await expect.element(orange).toHaveFocus();
  await expect.element(orange).toHaveAttribute("data-active-item");
  await expect.element(orange).toHaveAttribute("data-focus-visible", "true");
  await expect.element(apple).not.toHaveAttribute("data-focus-visible");
  await expect.element(banana).not.toHaveAttribute("data-focus-visible");
});

test("focuses the input in a filterable select", async () => {
  await page.getByRole("combobox", { name: "Filterable fruit" }).click();

  await expect
    .element(page.getByRole("combobox", { name: "Filter Filterable fruit" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("option", { name: "Apple" }))
    .toHaveAttribute("data-active-item");
});

// https://github.com/ariakit/ariakit/pull/6832#discussion_r3649290438
test("keeps focus on the items when typing in real-focus mode", async () => {
  const select = page.getByRole("combobox", { name: "Real focus fruit" });
  await select.click();
  await userEvent.keyboard("{ArrowDown}");
  const banana = page.getByRole("option", { name: "Banana" });
  await expect.element(banana).toHaveFocus();

  await userEvent.keyboard("{Backspace}");
  await expect.element(banana).toHaveFocus();
  await expect.element(select).not.toHaveFocus();

  await userEvent.keyboard("o");
  await expect
    .element(page.getByRole("option", { name: "Orange" }))
    .toHaveFocus();
  await expect.element(select).not.toHaveFocus();
});

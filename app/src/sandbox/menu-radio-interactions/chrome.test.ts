import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("default checked menu item", async () => {
  await page.getByRole("button", { name: "Sort" }).click();
  await expect
    .element(page.getByRole("menuitemradio", { name: "Popular" }))
    .toHaveAttribute("aria-checked", "true");
});

test("update checked menu item on click", async () => {
  const radio = page.getByRole("menuitemradio", { name: "Newest" });

  await page.getByRole("button", { name: "Sort" }).click();
  await radio.click();
  await expect.element(radio).toHaveAttribute("aria-checked", "true");
});

test("update checked menu item on enter", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("menuitemradio", { name: "Newest" }))
    .toHaveAttribute("aria-checked", "true");
});

test("update checked menu item on space", async () => {
  await userEvent.tab();
  await userEvent.keyboard(" ");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard(" ");
  await expect
    .element(page.getByRole("menuitemradio", { name: "Newest" }))
    .toHaveAttribute("aria-checked", "true");
});

// https://github.com/ariakit/ariakit/issues/9021
test("keep values and controlled items in sync when onChange renders at once", async () => {
  const name = page.getByRole("menuitemradio", { name: "Name" });
  const size = page.getByRole("menuitemradio", { name: "Size" });
  const order = page.getByRole("status", { name: "Menu order" });
  await page.getByRole("button", { name: "Files" }).click();
  await expect.element(name).toHaveAttribute("aria-checked", "true");
  await size.click();
  await expect.element(size).toHaveAttribute("aria-checked", "true");
  await expect.element(name).toHaveAttribute("aria-checked", "false");
  await expect.element(order).toHaveTextContent("Size");
  await name.click();
  await expect.element(name).toHaveAttribute("aria-checked", "true");
  await expect.element(size).toHaveAttribute("aria-checked", "false");
  await expect.element(order).toHaveTextContent("Name");
});

// https://github.com/ariakit/ariakit/issues/9021
test("check an uncontrolled item when onChange renders at once", async () => {
  const list = page.getByRole("menuitemradio", { name: "List" });
  const board = page.getByRole("menuitemradio", { name: "Board" });
  await page.getByRole("button", { name: "Layout: List" }).click();
  await expect.element(list).toHaveAttribute("aria-checked", "true");
  await board.click();
  await expect
    .element(page.getByRole("button", { name: "Layout: Board" }))
    .toBeVisible();
  await expect.element(board).toHaveAttribute("aria-checked", "true");
  await expect.element(list).toHaveAttribute("aria-checked", "false");
});

// https://github.com/ariakit/ariakit/issues/9021
test("check the picked item when onChange reorders the items at once", async () => {
  const items = page.getByRole("menuitemradio", { checked: true });
  const getCheckedItems = () => items.elements().map((el) => el.textContent);
  await page.getByRole("button", { name: "Options" }).click();
  await expect.poll(getCheckedItems).toEqual(["Light", "Table"]);
  await page.getByRole("menuitemradio", { name: "Dark" }).click();
  await expect.poll(getCheckedItems).toEqual(["Dark", "Table"]);
  await page.getByRole("menuitemradio", { name: "Chart" }).click();
  await expect.poll(getCheckedItems).toEqual(["Chart", "Dark"]);
});

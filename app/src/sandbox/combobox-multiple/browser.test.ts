import { expect, test } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

test("scroll offscreen item into view after selecting it", async () => {
  await page.getByRole("combobox").click();
  await expect
    .element(page.getByRole("combobox"))
    .toHaveAttribute("aria-expanded", "true");
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await userEvent.keyboard("pin");
  await expect
    .element(page.getByRole("option", { name: "Hot dog" }))
    .toHaveLength(0);
  await expect
    .element(page.getByRole("listbox"))
    .toHaveAttribute("aria-busy", "false");
  await expect
    .element(page.getByRole("option", { name: "Pineapple" }))
    .toBeInViewport();
  await expect.element(page.getByRole("combobox")).toHaveFocus();
  page.getByRole("combobox").element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("option", { name: "Pineapple" }))
    .toHaveAttribute("data-active-item");
  page.getByRole("combobox").element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("combobox")).toHaveValue("");
  await expect
    .element(page.getByRole("option", { name: "Hot dog" }))
    .not.toBeInViewport();
  await expect
    .element(page.getByRole("option", { name: "Pasta" }))
    .toBeInViewport();
  await expect
    .element(page.getByRole("option", { name: "Pineapple" }))
    .toBeInViewport();
  await expect
    .element(page.getByRole("option", { name: "Pineapple" }))
    .toHaveAttribute("data-active-item");
  await expect
    .element(page.getByRole("option", { name: "Pineapple" }))
    .toHaveAttribute("aria-selected", "true");
});

test("scroll after hovering over an item", async () => {
  await page.getByRole("combobox").click();
  await page.getByRole("option", { name: "Apple" }).hover();
  await commands.wheel(0, 200);
  await expect
    .element(page.getByRole("option", { name: "Apple" }))
    .not.toBeInViewport();
});

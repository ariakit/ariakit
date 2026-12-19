import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("auto-selects the first filtered option and restores it on reopen", async () => {
  const select = page.getByRole("combobox", {
    name: "Searchable favorite fruit",
  });
  const search = page.getByRole("combobox", { name: "Search fruits" });
  await select.click();
  await userEvent.keyboard("c");
  await expect
    .element(page.getByRole("option", { name: "Cake" }))
    .toHaveAttribute("data-active-item");
  await userEvent.keyboard("h");
  await expect
    .element(page.getByRole("option", { name: "Cherry" }))
    .toHaveAttribute("data-active-item");
  await userEvent.keyboard("o");
  await expect
    .element(page.getByRole("option", { name: "Chocolate" }))
    .toHaveAttribute("data-active-item");
  await userEvent.keyboard("{Enter}");

  await select.click();
  await expect
    .element(page.getByRole("option", { name: "Chocolate" }))
    .toHaveAttribute("data-active-item");
  await search.fill("a");
  await expect
    .element(page.getByRole("option", { name: "Apple" }))
    .toHaveAttribute("data-active-item");
  await userEvent.keyboard("s");
  await expect
    .element(page.getByRole("option", { name: "Pasta" }))
    .toHaveAttribute("data-active-item");
  await userEvent.keyboard("{Backspace}");
  await expect
    .element(page.getByRole("option", { name: "Apple" }))
    .toHaveAttribute("data-active-item");
});

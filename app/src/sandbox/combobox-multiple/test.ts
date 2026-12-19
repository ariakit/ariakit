import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const input = page.getByRole("combobox");
const banana = page.getByRole("option", { name: "Banana" });
const apple = page.getByRole("option", { name: "Apple" });
const burger = page.getByRole("option", { name: "Burger" });

test("default checked", async () => {
  await input.click();
  await expect
    .element(page.getByRole("option", { name: "Bacon" }))
    .toHaveAttribute("aria-selected", "true");
});

test("check/uncheck with click", async () => {
  await input.click();
  await burger.click();
  await banana.click();
  await expect.element(burger).toHaveAttribute("aria-selected", "true");
  await expect.element(banana).toHaveAttribute("aria-selected", "true");
  await burger.click();
  await expect.element(burger).toHaveAttribute("aria-selected", "false");
  await banana.click();
  await expect.element(banana).toHaveAttribute("aria-selected", "false");
});

test("check/uncheck with enter", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(banana).toHaveAttribute("aria-selected", "false");
  await userEvent.keyboard("{Enter}");
  await expect.element(banana).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{Enter}");
  await expect.element(banana).toHaveAttribute("aria-selected", "false");
});

test("check/uncheck item after filtering", async () => {
  await userEvent.tab();
  await userEvent.keyboard("b");
  await expect.element(apple).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("option", { name: "Bacon" }))
    .toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{Enter}");
  await expect.element(apple).toHaveAttribute("aria-selected", "false");
  await expect
    .element(page.getByRole("option", { name: "Bacon" }))
    .toHaveAttribute("aria-selected", "false");
  await expect.element(input).toHaveValue("");
  await userEvent.keyboard("ap");
  // The input can update before the filtered options render.
  await expect
    .element(page.getByRole("option").last())
    .toHaveAccessibleName("Pineapple");
  await userEvent.keyboard("{ArrowUp}");
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("option", { name: "Pineapple" }))
    .toHaveAttribute("aria-selected", "true");
  await expect.element(input).toHaveValue("");
  await expect
    .element(page.getByRole("option", { name: "Pizza" }))
    .toBeInTheDocument();
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(page.getByRole("option", { name: "Pizza" }));
});

test("open with keyboard, then try to open again", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("listbox")).toBeVisible();
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(apple);
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("listbox")).toBeVisible();
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(apple);
});

test("no result", async () => {
  await userEvent.tab();
  await userEvent.keyboard("zzz");
  await expect.element(page.getByText("No results found")).toBeVisible();
});

import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/pull/6832#discussion_r3649287442
test("closes the modal popover with Escape from the input inside it", async () => {
  const select = page.getByRole("combobox", { name: "Favorite fruit" });
  await select.click();

  const input = page.getByRole("combobox", { name: "Search fruits" });
  await expect.element(input).toHaveFocus();
  await expect
    .element(page.getByRole("option", { name: "Apple" }))
    .toBeVisible();

  input.element().focus();
  await userEvent.keyboard("{Escape}");

  await expect.element(input).not.toBeInTheDocument();
  await expect.element(select).toHaveAttribute("aria-expanded", "false");
  await expect.element(select).toHaveFocus();
});

test("keeps the combobox select interactive while the rest is inert", async () => {
  const select = page.getByRole("combobox", { name: "Favorite fruit" });
  await select.click();

  const input = page.getByRole("combobox", { name: "Search fruits" });
  await expect.element(input).toHaveFocus();
  await expect
    .element(page.getByRole("button", { name: "Outside" }))
    .toHaveAttribute("inert", "");
  await expect.element(select).not.toHaveAttribute("inert");

  // The browser refuses focus on inert content, so focus stays in the popover
  // even when something tries to move it outside.
  page.getByRole("button", { name: "Outside" }).element().focus();
  await expect.element(input).toHaveFocus();

  // The select is a persistent element of the modal context, so it keeps
  // toggling the popover instead of being blocked by it.
  await select.click();

  await expect.element(input).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("button", { name: "Outside" }))
    .not.toHaveAttribute("inert");
});

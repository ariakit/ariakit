import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/pull/6832#discussion_r3650306380
test("keeps the value when a descendant consumes Escape", async () => {
  const select = page.getByRole("combobox", { name: "Descendant" });
  await select.click();
  await userEvent.keyboard("{ArrowDown}");

  await expect.element(select).toHaveTextContent("Banana");

  const button = page.getByRole("button", { name: "Handles escape" });
  await button.click();
  await expect.element(button).toHaveFocus();
  await userEvent.keyboard("{Escape}");

  // The popover staying open is what proves the reset can't have committed, so
  // it is asserted before the value.
  await expect.element(page.getByRole("listbox")).toBeVisible();
  await expect.element(select).toHaveTextContent("Banana");
});

// https://github.com/ariakit/ariakit/pull/6832#discussion_r3650306380
test("keeps the value when a descendant stops the Escape propagation", async () => {
  const select = page.getByRole("combobox", { name: "Propagation" });
  await select.click();
  await userEvent.keyboard("{ArrowDown}");

  await expect.element(select).toHaveTextContent("Banana");

  const button = page.getByRole("button", { name: "Stops propagation" });
  await button.click();
  await expect.element(button).toHaveFocus();
  await userEvent.keyboard("{Escape}");

  // The popover staying open is what proves the reset can't have committed, so
  // it is asserted before the value.
  await expect.element(page.getByRole("listbox")).toBeVisible();
  await expect.element(select).toHaveTextContent("Banana");
  await page.getByRole("option", { name: "Banana" }).click();
  await expect.element(select).toHaveTextContent("Banana");
});

test("doesn't reset for a different close from a consumed Escape", async () => {
  const select = page.getByRole("combobox", { name: "Descendant close" });
  await select.click();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(select).toHaveTextContent("Banana");
  const button = page.getByRole("button", {
    name: "Consumes Escape and closes",
  });
  await button.click();
  await expect.element(button).toHaveFocus();

  await userEvent.keyboard("{Escape}");

  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
  await expect.element(select).toHaveTextContent("Banana");
});

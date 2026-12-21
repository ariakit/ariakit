import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

// examples/select-combobox-focus-within/test.ts
test("shows and hides the cancel button with popover focus", async () => {
  const select = page.getByRole("combobox", { name: "Favorite fruit" });
  await select.click();
  const search = page.getByRole("combobox", { name: "Search..." });
  const cancel = page.getByRole("button", { name: "Clear input" });
  await expect.element(search).toHaveFocus();
  await expect.element(cancel).toHaveAttribute("data-visible");

  await userEvent.tab();
  await expect.element(cancel).toHaveFocus();
  await expect.element(cancel).toHaveAttribute("data-visible");
  await userEvent.keyboard("{Enter}");
  await expect.element(search).toHaveFocus();
  await expect.element(cancel).toHaveAttribute("data-visible");

  await userEvent.tab({ shift: true });
  await expect.element(select).toHaveFocus();
  await expect.element(cancel).not.toHaveAttribute("data-visible");
  await userEvent.keyboard("b");
  await expect.element(search).toHaveFocus();
  await expectActiveDescendant(page.getByRole("option", { name: "Bacon" }));
  await expect.element(cancel).toHaveAttribute("data-visible");

  await userEvent.keyboard("ho");
  await userEvent.tab({ shift: true });
  await expect.element(select).toHaveFocus();
  await expect.element(cancel).toHaveAttribute("data-visible");
  await cancel.click();
  await expect.element(search).toHaveFocus();
  await expect.element(search).toHaveValue("");
  await expect.element(cancel).toHaveAttribute("data-visible");

  await userEvent.tab();
  await expect.element(cancel).toHaveFocus();
  await userEvent.tab();
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
});

// examples/select-combobox-focus-within/test.ts
test("tracks focus within the select composition", async () => {
  const group = page.getByRole("group");
  await expect.element(group).not.toHaveClass("focus-within");
  await userEvent.tab();
  await expect.element(group).toHaveClass("focus-within");
  await userEvent.tab();
  await expect.element(group).not.toHaveClass("focus-within");
  await userEvent.tab({ shift: true });
  await expect.element(group).toHaveClass("focus-within");
  await userEvent.keyboard("{Enter}");
  await userEvent.tab();
  await userEvent.tab();
  await expect.element(group).not.toHaveClass("focus-within");
});

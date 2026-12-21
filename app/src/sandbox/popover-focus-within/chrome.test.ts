import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("tracks focus within the popover trigger group", async () => {
  const group = page.getByRole("group");

  await expect.element(group).not.toHaveClass("focus-within");
  await userEvent.tab();
  await expect.element(group).toHaveClass("focus-within");
  await userEvent.tab();
  await expect.element(group).not.toHaveClass("focus-within");
  await userEvent.tab({ shift: true });
  await expect.element(group).toHaveClass("focus-within");

  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("button", { name: "Accept" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "External button" }))
    .toHaveFocus();
  await expect.element(group).not.toHaveClass("focus-within");
});

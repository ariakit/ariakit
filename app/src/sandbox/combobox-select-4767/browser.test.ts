import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/pull/6832#discussion_r3652438488
test("clears focus-visible from the filterable select trigger", async () => {
  const select = page.getByRole("combobox", { name: "Filterable fruit" });
  const input = page.getByRole("combobox", { name: "Filter Filterable fruit" });

  await userEvent.tab();
  await userEvent.tab();
  await userEvent.tab();
  await expect.element(select).toHaveFocus();
  await expect.element(select).toHaveAttribute("data-focus-visible", "true");

  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveFocus();
  await expect.element(select).not.toHaveAttribute("data-focus-visible");
});

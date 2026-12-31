import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("cancels the indicator and restores focus with a new ref", async () => {
  const remove = page.getByRole("button", { name: "Delete draft" });
  const cancel = page.getByRole("button", { name: "Cancel" });
  await userEvent.tab();
  await expect.element(remove).toHaveFocus();
  await expect.element(remove).toHaveAttribute("accesskey", "d");
  const opener = remove.element();

  await userEvent.keyboard("{Enter}");
  await expect.element(cancel).toHaveFocus();
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Press Enter to Cancel");
  await expect.element(cancel).not.toHaveAttribute("data-focus-visible");
  await expect.element(remove).toHaveAttribute("title", "Confirm deletion");

  await userEvent.keyboard("{Enter}");
  await expect.element(cancel).not.toBeInTheDocument();
  await expect.element(remove).toHaveFocus();
  expect(remove.element()).toBe(opener);
});

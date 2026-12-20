import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/pull/6832
test("opens the dialog without highlighting an option", async () => {
  await page.getByRole("button", { name: "Move to folder" }).click();
  await expect
    .element(page.getByRole("listbox", { name: "Folders" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("listbox", { name: "Folders" }))
    .not.toHaveAttribute("aria-activedescendant");
  await expect
    .element(page.getByRole("option", { name: "Inbox" }))
    .not.toHaveAttribute("data-active-item");
  await expect.element(page.getByText("Highlighted: none")).toBeVisible();

  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("option", { name: "Inbox" }))
    .toHaveAttribute("data-active-item");
  await expect.element(page.getByText("Highlighted: Inbox")).toBeVisible();
});

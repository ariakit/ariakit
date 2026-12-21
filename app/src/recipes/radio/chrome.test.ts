import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("tabs to the checked radio and checks the next one with an arrow key", async () => {
  await userEvent.tab();
  await expect
    .element(page.getByRole("radio", { name: "Newest first" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("radio", { name: "Oldest first" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("radio", { name: "Oldest first" }))
    .toBeChecked();
  await expect
    .element(page.getByRole("radio", { name: "Newest first" }))
    .not.toBeChecked();
});

test("names the group with its label and checks the default sort", async () => {
  const group = page.getByRole("radiogroup", { name: "Sort comments by" });
  await expect
    .element(group.getByRole("radio", { name: "Newest first" }))
    .toBeChecked();
  await expect
    .element(group.getByRole("radio", { name: "Oldest first" }))
    .not.toBeChecked();
});

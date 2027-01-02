import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("tabs to the checked radio and checks the next one with an arrow key", async () => {
  await page.getByRole("textbox", { name: "Your name" }).click();
  await userEvent.tab();
  await expect
    .element(page.getByRole("radio", { name: "Yes, I’ll be there" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  const no = page.getByRole("radio", { name: "No, I can’t make it" });
  await expect.element(no).toHaveFocus();
  await expect.element(no).toBeChecked();
  await expect
    .element(page.getByRole("radio", { name: "Yes, I’ll be there" }))
    .not.toBeChecked();
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Send reply" }))
    .toHaveFocus();
});

test("names the group with its label and checks the default answer", async () => {
  const form = page.getByRole("form", { name: "Hana turns 30" });
  const group = form.getByRole("radiogroup", { name: "Can you come?" });
  await expect
    .element(group.getByRole("radio", { name: "Yes, I’ll be there" }))
    .toBeChecked();
  await expect
    .element(group.getByRole("radio", { name: "I don’t know yet" }))
    .not.toBeChecked();
});

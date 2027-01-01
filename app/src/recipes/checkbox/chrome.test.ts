import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("tabs to each checkbox and toggles it with Space", async () => {
  await page.getByRole("textbox", { name: "Email" }).click();
  for (const name of ["Edit pages", "Publish changes", "Invite other people"]) {
    await userEvent.tab();
    await expect.element(page.getByRole("checkbox", { name })).toHaveFocus();
  }
  await userEvent.keyboard(" ");
  await expect
    .element(page.getByRole("checkbox", { name: "Invite other people" }))
    .toBeChecked();
  await expect
    .element(page.getByRole("checkbox", { name: "Edit pages" }))
    .toBeChecked();
});

test("names the group with its legend and checks the default options", async () => {
  const form = page.getByRole("form", { name: "Invite a teammate" });
  const group = form.getByRole("group", { name: "They can" });
  await expect
    .element(group.getByRole("checkbox", { name: "Edit pages" }))
    .toBeChecked();
  await expect
    .element(group.getByRole("checkbox", { name: "Publish changes" }))
    .toBeChecked();
  await expect
    .element(group.getByRole("checkbox", { name: "Invite other people" }))
    .not.toBeChecked();
});

test("toggles each checkbox on its own", async () => {
  await page.getByText("Invite other people").click();
  await expect
    .element(page.getByRole("checkbox", { name: "Invite other people" }))
    .toBeChecked();
  await page.getByText("Edit pages").click();
  await expect
    .element(page.getByRole("checkbox", { name: "Edit pages" }))
    .not.toBeChecked();
  await expect
    .element(page.getByRole("checkbox", { name: "Publish changes" }))
    .toBeChecked();
});

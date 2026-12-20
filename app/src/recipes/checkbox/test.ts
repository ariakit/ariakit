import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("tabs to each checkbox and toggles it with Space", async () => {
  await userEvent.tab();
  await expect
    .element(page.getByRole("checkbox", { name: "Comments" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect
    .element(page.getByRole("checkbox", { name: "Mentions" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect
    .element(page.getByRole("checkbox", { name: "Weekly digest" }))
    .toHaveFocus();
  await userEvent.keyboard(" ");
  await expect
    .element(page.getByRole("checkbox", { name: "Weekly digest" }))
    .toBeChecked();
  await expect
    .element(page.getByRole("checkbox", { name: "Comments" }))
    .toBeChecked();
});

test("names the group with its legend and checks the default options", async () => {
  const group = page.getByRole("group", { name: "Notify me about" });
  await expect
    .element(group.getByRole("checkbox", { name: "Comments" }))
    .toBeChecked();
  await expect
    .element(group.getByRole("checkbox", { name: "Mentions" }))
    .toBeChecked();
  await expect
    .element(group.getByRole("checkbox", { name: "Weekly digest" }))
    .not.toBeChecked();
});

test("toggles each checkbox on its own", async () => {
  await page.getByText("Weekly digest").click();
  await expect
    .element(page.getByRole("checkbox", { name: "Weekly digest" }))
    .toBeChecked();
  await page.getByText("Comments").click();
  await expect
    .element(page.getByRole("checkbox", { name: "Comments" }))
    .not.toBeChecked();
  await expect
    .element(page.getByRole("checkbox", { name: "Mentions" }))
    .toBeChecked();
  await expect
    .element(page.getByRole("checkbox", { name: "Weekly digest" }))
    .toBeChecked();
});

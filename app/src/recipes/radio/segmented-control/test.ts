import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("tabs to the checked segment and checks the next one with an arrow key", async () => {
  await userEvent.tab();
  await expect
    .element(page.getByRole("radio", { name: "System" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("radio", { name: "Light" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("radio", { name: "Light" }))
    .toBeChecked();
  await expect
    .element(page.getByRole("radio", { name: "System" }))
    .not.toBeChecked();
});

test("checks a segment on click", async () => {
  await page.getByRole("radio", { name: "Dark" }).click();
  await expect.element(page.getByRole("radio", { name: "Dark" })).toBeChecked();
  await expect
    .element(page.getByRole("radio", { name: "System" }))
    .not.toBeChecked();
});

test("names the group and checks the default theme", async () => {
  const group = page.getByRole("radiogroup", { name: "Theme" });
  await expect
    .element(group.getByRole("radio", { name: "System" }))
    .toBeChecked();
  await expect
    .element(group.getByRole("radio", { name: "Light" }))
    .not.toBeChecked();
});

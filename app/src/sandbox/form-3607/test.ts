import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("show validation errors for nested array fields", async () => {
  await page.getByRole("button", { name: "Submit" }).click();

  await expect.element(page.getByText("Name is required")).toHaveLength(2);
  await expect
    .element(page.getByRole("textbox", { name: "Item 1 name" }))
    .toHaveAccessibleDescription("Name is required");
  await expect
    .element(page.getByRole("textbox", { name: "Item 2 name" }))
    .toHaveAccessibleDescription("Name is required");
});

test("clear error when nested field is filled", async () => {
  await page.getByRole("button", { name: "Submit" }).click();
  await expect
    .element(page.getByText("Name is required").first())
    .toBeVisible();

  await page.getByRole("textbox", { name: "Item 1 name" }).click();
  await userEvent.keyboard("Alice");

  await page.getByRole("button", { name: "Submit" }).click();
  await expect.element(page.getByText("Name is required")).toHaveLength(1);
  await expect
    .element(page.getByRole("textbox", { name: "Item 1 name" }))
    .not.toHaveAccessibleDescription("Name is required");
  await expect
    .element(page.getByRole("textbox", { name: "Item 2 name" }))
    .toHaveAccessibleDescription("Name is required");
});

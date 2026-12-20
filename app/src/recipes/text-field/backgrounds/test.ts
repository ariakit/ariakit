import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("names and describes the field on each background", async () => {
  await expect
    .element(page.getByRole("textbox", { name: "Email" }))
    .toHaveAccessibleDescription("One newsletter a month.");
  await expect
    .element(page.getByRole("textbox", { name: "Gift message" }))
    .toHaveAccessibleDescription("Printed on the card.");
  await expect
    .element(page.getByRole("textbox", { name: "Project name" }))
    .toHaveAccessibleDescription("Type the name to confirm.");
});

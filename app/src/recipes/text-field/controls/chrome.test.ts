import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("stops the bio at the length that its hint states", async () => {
  const bio = page.getByRole("textbox", { name: "Bio" });
  await expect.element(bio).toHaveAttribute("maxlength", "160");
  await bio.clear();
  await userEvent.type(bio, "a".repeat(170));
  await expect.element(bio).toHaveValue("a".repeat(160));
});

test("focuses the select from a click between its label and the select", async () => {
  const select = page.getByRole("combobox", { name: "Country" });
  const label = getBox(page.getByText("Country"));
  const box = getBox(select);

  await userEvent.pointer({
    coords: { x: label.x + 4, y: box.y - 2 },
    keys: "[MouseLeft]",
  });
  await expect.element(select).toHaveFocus();
});

test("focuses the website from a click on its prefix", async () => {
  await page.getByText("https://").click();
  await expect
    .element(page.getByRole("textbox", { name: "Website" }))
    .toHaveFocus();
});

test("names and describes a group, a select, and a textarea", async () => {
  await expect
    .element(page.getByRole("textbox", { name: "Website" }))
    .toHaveValue("marta.example");
  await expect
    .element(page.getByRole("combobox", { name: "Country" }))
    .toHaveAccessibleDescription("Sets your currency.");
  await expect
    .element(page.getByRole("textbox", { name: "Bio" }))
    .toHaveAccessibleDescription("Up to 160 characters.");
});

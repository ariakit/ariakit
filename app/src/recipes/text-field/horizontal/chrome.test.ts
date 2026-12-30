import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("puts the label beside the field and stacks it when narrow", async () => {
  const label = page.getByText("Full name");
  const field = page.getByRole("textbox", { name: "Full name" });
  const hint = page.getByText("Used on invoices.");
  await page.viewport(1024, 800);
  await expect
    .poll(() => {
      const labelBox = getBox(label);
      const fieldBox = getBox(field);
      const hintBox = getBox(hint);

      return {
        // The label box reaches the field, so a click in the gap focuses it.
        beside: fieldBox.x >= labelBox.x + labelBox.width,
        hintUnderField: Math.round(hintBox.x) === Math.round(fieldBox.x),
      };
    })
    .toEqual({ beside: true, hintUnderField: true });
  await page.viewport(320, 800);
  await expect
    .poll(() => {
      const labelBox = getBox(label);
      const fieldBox = getBox(field);

      return fieldBox.y >= labelBox.y + labelBox.height;
    })
    .toBe(true);
});

test("focuses the field from a click between the label and the field", async () => {
  const field = page.getByRole("textbox", { name: "Full name" });
  await page.viewport(1024, 800);
  const label = getBox(page.getByText("Full name"));
  const box = getBox(field);

  // The column gap between the label and the field belongs to neither element
  // without the label padding.
  await userEvent.pointer({
    coords: { x: box.x - 4, y: label.y + label.height / 2 },
    keys: "[MouseLeft]",
  });
  await expect.element(field).toHaveFocus();
});

test("names and describes the horizontal fields", async () => {
  await expect
    .element(page.getByRole("textbox", { name: "Full name" }))
    .toHaveAccessibleDescription("Used on invoices.");
  await expect
    .element(page.getByRole("textbox", { name: "Billing email" }))
    .toHaveValue("marta@example.com");
  await expect
    .element(page.getByRole("textbox", { name: "Phone" }))
    .toHaveAccessibleDescription("Enter the full number.");
  await expect
    .element(page.getByRole("textbox", { name: "Phone" }))
    .toHaveAttribute("aria-invalid", "true");
});

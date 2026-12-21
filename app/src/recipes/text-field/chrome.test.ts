import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("focuses the field from a click between the label and the field", async () => {
  const field = page.getByRole("textbox", { name: "Display name" });
  const label = getBox(page.getByText("Display name"));
  const box = getBox(field);

  // The gap between the label and the field belongs to neither element.
  await userEvent.pointer({
    coords: { x: label.x + 4, y: box.y - 2 },
    keys: "[MouseLeft]",
  });
  await expect.element(field).toHaveFocus();
});

test("names the field with its label and describes it with the hint", async () => {
  const field = page.getByRole("textbox", { name: "Display name" });
  await expect.element(field).toHaveValue("Marta Oliveira");
  await expect
    .element(field)
    .toHaveAccessibleDescription(
      "Shown on your profile and next to your comments.",
    );
  await expect.element(field).not.toHaveAttribute("aria-invalid");
});

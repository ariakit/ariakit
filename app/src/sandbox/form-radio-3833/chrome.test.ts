import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// Regression: when FormRadio is inside a RadioProvider, the radio store's
// auto-generated id must not override the form field name attribute.
test("FormRadio uses form field name inside RadioProvider", () => {
  const names = page
    .getByRole("radio", { name: "Red" })
    .or(page.getByRole("radio", { name: "Green" }))
    .or(page.getByRole("radio", { name: "Blue" }))
    .elements()
    .map((el) => (el as HTMLInputElement).name);

  expect(names.length).toBe(3);
  for (const name of names) {
    expect(name).toBe("color");
  }
});

test("validation error shows after blur", async () => {
  page.getByRole("radio", { name: "Red" }).element().focus();
  await userEvent.tab();
  await expect.element(page.getByText("Please select a color.")).toBeVisible();
});

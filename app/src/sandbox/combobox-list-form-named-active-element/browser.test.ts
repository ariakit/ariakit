import { expect, test } from "vitest";
import { page } from "vitest/browser";

// A form named activeElement can shadow the document getter.
// https://github.com/ariakit/ariakit/issues/7230
test("moves focus from the list to the combobox past a named activeElement form", async () => {
  const focusHistory = page.getByRole("status", { name: "Focus history" });
  await expect.element(focusHistory).toHaveTextContent("none");

  // Click the list's own padding band. A centered click would land on an item
  // and exercise the composite item redirect instead of the list one.
  await page
    .getByRole("listbox", { name: "Fruit options" })
    .click({ position: { x: 8, y: 8 } });

  await expect.element(focusHistory).toHaveTextContent("list → combobox");
});

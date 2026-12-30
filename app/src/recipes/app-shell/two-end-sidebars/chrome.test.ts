import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { addStyle } from "#app/test-utils/browser.ts";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("names the editor screen and the fill field", async () => {
  // The document title starts the heading outline above the mock page.
  await expect
    .element(page.getByRole("heading", { name: "Spring Sale Landing Page" }))
    .toHaveProperty("tagName", "H1");
  const properties = page.getByRole("complementary", { name: "Properties" });
  await expect
    .element(properties.getByRole("textbox", { name: "Fill" }))
    .toHaveValue("#111827");
});

// The rail width adds up the frame paddings around a button. Each one rounds to
// a whole pixel on its own, so the sum must round the same way.
// https://github.com/ariakit/ariakit/issues/8179
test("keeps the tool rail buttons square", async () => {
  const button = page
    .getByRole("complementary", { name: "Tools" })
    .getByRole("radio", { name: "Move" });
  await expect.element(button).toBeVisible();
  const box = getBox(button);
  expect(box.width).toBe(box.height);
});

// Chrome resolves a half-pixel round() differently under zoom in a plain custom
// property than in a registered one, which frame padding uses.
// https://github.com/ariakit/ariakit/issues/8179
test("keeps the tool rail buttons square at 90% zoom", async () => {
  addStyle("html { zoom: 0.9; }");
  const rail = page.getByRole("complementary", { name: "Tools" });
  const button = rail.getByRole("radio", { name: "Move" });
  await expect.element(button).toBeVisible();
  // The sidebar width follows the zoom through a transition.
  await expect
    .poll(() => {
      const box = getBox(button);
      return Math.abs(box.width - box.height);
    })
    .toBeLessThan(1);
});

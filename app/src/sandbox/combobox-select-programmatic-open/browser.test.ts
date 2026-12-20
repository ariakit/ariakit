import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// Taking focus is what moves the page, so a picker that opens outside the
// viewport is scrolled into view rather than left where the user cannot see the
// listbox they are now navigating.
// https://github.com/ariakit/ariakit/issues/7068
test("scrolls the picker into view when it opens outside the viewport", async () => {
  const select = page.getByRole("combobox", { name: "Vegetable" });
  expect(document.activeElement).toBe(document.body);
  expect(window.scrollY).toBe(0);
  await expect.element(select).not.toBeInViewport();

  await userEvent.keyboard("{F2}");

  await expect.element(page.getByRole("listbox")).toBeVisible();
  await expect.element(select).toBeInViewport();
  expect(window.scrollY).toBeGreaterThan(0);
  await expect.element(select).toHaveFocus();
});

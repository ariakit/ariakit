import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("starts at the current step on one row", async () => {
  const trail = page.getByRole("navigation", { name: "Breadcrumb" });
  await expect.element(trail.getByText("Warehouse checklist")).toBeInViewport({
    ratio: 1,
  });
  const box = getBox(trail);
  const inRow = (rect: DOMRect) =>
    rect.left >= box.left - 1 && rect.right <= box.right + 1;
  expect(inRow(getBox(trail.getByCss("[aria-current]")))).toBe(true);
  expect(inRow(getBox(trail.getByRole("link").first()))).toBe(false);
});

test("scrolls an earlier link into view on focus", async () => {
  const first = page
    .getByRole("navigation", { name: "Breadcrumb" })
    .getByRole("link", { name: "Northwind" });
  first.element().focus();
  await expect.element(first).toBeInViewport({ ratio: 1 });
});

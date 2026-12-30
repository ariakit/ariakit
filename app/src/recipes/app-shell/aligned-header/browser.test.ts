import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("aligns the search field and breadcrumbs with the page, and keeps the field clear of the side parts", async () => {
  const search = page
    .getByRole("textbox", { name: "Search the docs" })
    .element().parentElement;
  if (!search) throw new Error("Missing search field container");
  const column = page.getByRole("heading", { name: "Installation" }).element();
  const breadcrumb = page
    .getByRole("navigation", { name: "Breadcrumb" })
    .element();
  const expectAligned = async () => {
    for (const part of [search, breadcrumb]) {
      await expect
        .poll(() => {
          const partBox = part.getBoundingClientRect();
          const columnBox = column.getBoundingClientRect();
          const start = Math.abs(partBox.x - columnBox.x);
          const end = Math.abs(
            partBox.x + partBox.width - (columnBox.x + columnBox.width),
          );
          return Math.max(start, end);
        })
        .toBeLessThan(0.5);
    }
  };
  await page.viewport(1280, 620);
  await expectAligned();
  const openColumn = column.getBoundingClientRect();
  const toggle = page.getByRole("button", { name: "Toggle navigation" });
  const sidebar = page.getByRole("navigation", { name: "Guides" });
  await toggle.click();
  await expect.element(sidebar).not.toBeInTheDocument();
  await expectAligned();
  await toggle.click();
  await expect.element(sidebar).toBeVisible();
  // The panel shows before the column starts to move.
  await expect
    .poll(() => column.getBoundingClientRect().x)
    .toBeCloseTo(openColumn.x, 0);
  await expectAligned();
  await page.viewport(500, 620);
  const brand = page.getByRole("link", { name: "Acme Docs" });
  await expect
    .poll(() => {
      const box = getBox(brand);
      return search.getBoundingClientRect().x - (box.x + box.width);
    })
    .toBeGreaterThan(0);
  const signIn = page.getByRole("button", { name: "Sign in" });
  await expect
    .poll(() => {
      const box = search.getBoundingClientRect();
      return getBox(signIn).x - (box.x + box.width);
    })
    .toBeGreaterThan(0);
  await expect.poll(() => document.documentElement.scrollWidth).toBe(500);
});

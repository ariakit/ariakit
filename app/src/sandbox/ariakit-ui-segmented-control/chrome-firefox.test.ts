import { expect, test } from "vitest";
import { page, userEvent, commands } from "vitest/browser";

// The outline that marks the selected cell would otherwise look the same as the
// focus ring, which replaces it.
test("shows keyboard focus on a selected joined cell in forced colors", async () => {
  await commands.emulateMedia({ forcedColors: "active" });
  const group = page.getByRole("radiogroup", {
    exact: false,
    name: "Joined cells",
  });
  const list = group.getByRole("radio", { exact: false, name: "List" });
  const grid = group.getByRole("radio", { exact: false, name: "Grid" });
  const listCell = list.element().closest("label");
  const gridCell = grid.element().closest("label");
  await expect.element(listCell).toHaveStyle("outline-offset: -4px");
  await expect.element(listCell).toHaveStyle("outline-width: 2px");
  list.element().focus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(grid).toBeChecked();
  // The mark of a selected cell leaves a gap to its edge. The ring is wider and
  // covers the edge.
  await expect.element(gridCell).toHaveStyle("outline-width: 4px");
});

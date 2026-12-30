import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { addStyle, expectActiveDescendant } from "#app/test-utils/browser.ts";

const input = page.getByRole("combobox", { name: "Direction" });
const topLeft = page.getByRole("gridcell", { name: "Top Left" });
const topCenter = page.getByRole("gridcell", { name: "Top Center" });
const topRight = page.getByRole("gridcell", { name: "Top Right" });

test("move cursor without moving through items", async () => {
  await input.click();
  await userEvent.keyboard("abc");
  await expect.element(input).toHaveProperty("selectionStart", 3);
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(input).toHaveProperty("selectionStart", 2);
  await expect
    .element(page.getByRole("gridcell", { selected: true }))
    .toHaveLength(0);
  await userEvent.keyboard("{Home}");
  await expect.element(input).toHaveProperty("selectionStart", 0);
  await expect
    .element(page.getByRole("gridcell", { selected: true }))
    .toHaveLength(0);
});

test("move through items without moving the cursor", async () => {
  await input.click();
  await userEvent.keyboard("abc");
  await expect.element(input).toHaveProperty("selectionStart", 3);
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(topLeft);
  await userEvent.keyboard("{End}");
  await expectActiveDescendant(topRight);
  await userEvent.keyboard("{ArrowLeft}");
  await expectActiveDescendant(topCenter);
  await expect.element(input).toHaveProperty("selectionStart", 3);
  await userEvent.keyboard("{Home}");
  await expectActiveDescendant(topLeft);
  await expect.element(input).toHaveProperty("selectionStart", 3);
});

test("move through items moving the cursor", async () => {
  // On macOS, End scrolls the page before it can move the input caret.
  addStyle("html { overflow: hidden }");
  await input.click();
  await userEvent.keyboard("abc");
  await expect.element(input).toHaveProperty("selectionStart", 3);
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(topLeft);
  await userEvent.keyboard("{End}");
  await expectActiveDescendant(topRight);
  await userEvent.keyboard("{Home}");
  await userEvent.keyboard("{Home}");
  await expectActiveDescendant(topLeft);
  await expect.element(input).toHaveProperty("selectionStart", 0);
  await userEvent.keyboard("{End}");
  await expectActiveDescendant(topRight);
  await expect.element(input).toHaveProperty("selectionStart", 0);
  await userEvent.keyboard("{End}");
  await expectActiveDescendant(topRight);
  await expect.element(input).toHaveProperty("selectionStart", 3);
  await userEvent.keyboard("{ArrowLeft}");
  await expectActiveDescendant(topCenter);
  await expect.element(input).toHaveProperty("selectionStart", 3);
  await userEvent.keyboard("{ArrowLeft}");
  await expectActiveDescendant(topLeft);
  await expect.element(input).toHaveProperty("selectionStart", 3);
  await userEvent.keyboard("{ArrowLeft}");
  await expectActiveDescendant(topLeft);
  await expect.element(input).toHaveProperty("selectionStart", 2);
});

// Reproduces https://github.com/ariakit/ariakit/issues/7305
test("uses the nested grid role for groups and rows", async () => {
  await page.getByRole("combobox", { name: "Grouped direction" }).click();
  const grid = page.getByRole("grid", { name: "Grouped directions" });
  await expect.element(grid.getByRole("rowgroup")).toBeInTheDocument();
  await expect.element(grid.getByRole("row")).toBeInTheDocument();
  await expect.element(grid.getByRole("gridcell")).toHaveLength(2);
});

// Reproduces https://github.com/ariakit/ariakit/issues/7305
test("preserves grid roles with explicit-store hooks", async () => {
  await page.getByRole("combobox", { name: "Hook direction" }).click();
  const grid = page.getByRole("grid", { name: "Hook directions" });
  await expect.element(grid.getByRole("rowgroup")).toBeInTheDocument();
  await expect.element(grid.getByRole("row")).toBeInTheDocument();
  await expect.element(grid.getByRole("gridcell")).toHaveLength(2);
});

// Reproduces https://github.com/ariakit/ariakit/issues/7305
test("preserves grid roles for explicit-store hooks under another popup", async () => {
  await page.getByRole("combobox", { name: "Nested hook direction" }).click();
  const grid = page.getByRole("grid", { name: "Nested hook directions" });
  await expect.element(grid.getByRole("rowgroup")).toBeInTheDocument();
  await expect.element(grid.getByRole("row")).toBeInTheDocument();
  await expect.element(grid.getByRole("gridcell")).toHaveLength(2);
});

import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("selects rows with clicks, Shift-clicks, and checkboxes", async () => {
  const grid = page.getByRole("grid", { name: "Files" });
  await expect.element(grid).toHaveAttribute("aria-multiselectable", "true");
  const selectAll = grid.getByRole("checkbox", { name: "Select all files" });
  const rowOf = (name: string) =>
    grid.getByRole("row", { name: new RegExp(`^Select ${name} `) });
  await expect.element(page.getByText("1 selected")).toBeVisible();
  await expect.element(selectAll).toHaveAttribute("aria-checked", "mixed");

  // A click on the content of a row toggles it like its checkbox.
  await grid.getByRole("rowheader", { name: "budget-2027.xlsx" }).click();
  await expect
    .element(rowOf("budget-2027.xlsx"))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(grid.getByRole("checkbox", { name: "Select budget-2027.xlsx" }))
    .toBeChecked();
  await expect.element(page.getByText("2 selected")).toBeVisible();

  // Shift selects the rows between the last click and this one, not the text
  // between them.
  await grid
    .getByRole("rowheader", { name: "team-photo.jpg" })
    .click({ modifiers: ["Shift"] });
  // Focus moves to the clicked cell, so the keys act from there.
  await expect
    .element(grid.getByRole("rowheader", { name: "team-photo.jpg" }))
    .toHaveFocus();
  for (const name of ["launch-banner.png", "contract-draft.docx"]) {
    await expect.element(rowOf(name)).toHaveAttribute("aria-selected", "true");
  }
  await expect.element(page.getByText("5 selected")).toBeVisible();
  const selectedText = getSelection()?.toString();
  expect(selectedText).toBe("");

  await grid.getByRole("checkbox", { name: "Select inventory.csv" }).click();
  await expect.element(selectAll).toBeChecked();
  await expect.element(page.getByText("6 selected")).toBeVisible();

  await page.getByRole("button", { name: "Clear selection" }).click();
  await expect
    .element(page.getByRole("heading", { name: "Files" }))
    .toBeVisible();
  await expect.element(selectAll).not.toBeChecked();
});

test("doesn't select text on a double click on a row", async () => {
  const grid = page.getByRole("grid", { name: "Files" });
  await grid.getByRole("rowheader", { name: "budget-2027.xlsx" }).dblClick();
  const selectedText = getSelection()?.toString();
  expect(selectedText).toBe("");
  // Each click toggles the row, so it ends where it started.
  await expect
    .element(grid.getByRole("row", { name: /^Select budget-2027\.xlsx / }))
    .toHaveAttribute("aria-selected", "false");
});

test("moves between the cells with the arrow keys", async () => {
  const grid = page.getByRole("grid", { name: "Files" });
  // A click on a column header focuses it and leaves the selection alone.
  await grid.getByRole("columnheader", { name: "Name" }).click();
  await expect
    .element(grid.getByRole("columnheader", { name: "Name" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(grid.getByRole("rowheader", { name: "q3-report.pdf" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(grid.getByRole("rowheader", { name: "budget-2027.xlsx" }))
    .toHaveFocus();

  // Enter on a cell leaves the row to its checkbox. If Enter toggled the row,
  // Space on the checkbox would toggle it back.
  await userEvent.keyboard("{Enter}");
  await userEvent.keyboard("{ArrowLeft}");
  await expect
    .element(grid.getByRole("checkbox", { name: "Select budget-2027.xlsx" }))
    .toHaveFocus();
  await userEvent.keyboard(" ");
  await expect
    .element(grid.getByRole("row", { name: /^Select budget-2027\.xlsx / }))
    .toHaveAttribute("aria-selected", "true");
  await expect.element(page.getByText("2 selected")).toBeVisible();
});

test("selects all rows and keeps focus in the grid when the selection clears", async () => {
  const grid = page.getByRole("grid", { name: "Files" });
  const selectAll = grid.getByRole("checkbox", { name: "Select all files" });
  await selectAll.click();
  await expect.element(page.getByText("6 selected")).toBeVisible();
  await selectAll.click();
  await expect
    .element(page.getByRole("heading", { name: "Files" }))
    .toBeVisible();

  // The clear button leaves with the selection, so focus moves to the first
  // item of the grid.
  await grid.getByRole("rowheader", { name: "budget-2027.xlsx" }).click();
  await page.getByRole("button", { name: "Clear selection" }).click();
  await expect
    .element(page.getByRole("heading", { name: "Files" }))
    .toBeVisible();
  await expect.element(selectAll).toHaveFocus();

  // A range after clearing doesn't start from the cleared row.
  await grid
    .getByRole("rowheader", { name: "launch-banner.png" })
    .click({ modifiers: ["Shift"] });
  await expect.element(page.getByText("1 selected")).toBeVisible();
});

test("doesn't scroll when a Shift-click focuses a row at the edge of the page", async () => {
  // A short page, so the last row is only partly in view.
  await page.viewport(1024, 400);
  const grid = page.getByRole("grid", { name: "Files" });
  const lastCell = grid.getByRole("rowheader", { name: "inventory.csv" });
  const box = getBox(lastCell);

  expect(box.y).toBeLessThan(400);
  expect(box.y + box.height).toBeGreaterThan(400);

  // A Shift-click focuses the cell like a press, which doesn't scroll it. The
  // mouse clicks at the point, because a locator click would first scroll the
  // cell into view.
  await userEvent.keyboard("{Shift>}");
  await userEvent.pointer({
    coords: { x: box.x + 8, y: box.y + 4 },
    keys: "[MouseLeft]",
  });
  await userEvent.keyboard("{/Shift}");
  await expect.element(lastCell).toHaveFocus();
  await expect.element(page.getByText("2 selected")).toBeVisible();
  expect(window.scrollY).toBe(0);
});

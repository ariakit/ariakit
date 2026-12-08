import { click, press, q } from "@ariakit/test";
import { expect, test } from "vitest";

const getRow = (name: string) => q.row(new RegExp(`^Select ${name} `));

test("selects rows with clicks, Shift-clicks, and checkboxes", async () => {
  expect(q.grid("Files")).toHaveAttribute("aria-multiselectable", "true");
  const selectAll = q.checkbox("Select all files");
  expect(q.text("1 selected")).toBeInTheDocument();
  expect(selectAll).toHaveAttribute("aria-checked", "mixed");

  // A click on the content of a row toggles it like its checkbox.
  await click(q.rowheader("budget-2027.xlsx"));
  expect(getRow("budget-2027.xlsx")).toHaveAttribute("aria-selected", "true");
  expect(q.checkbox("Select budget-2027.xlsx")).toBeChecked();
  expect(q.text("2 selected")).toBeInTheDocument();

  // Shift selects the rows between the last click and this one.
  await click(q.rowheader("team-photo.jpg"), { shiftKey: true });
  // Focus moves to the clicked cell, so the keys act from there.
  expect(q.rowheader("team-photo.jpg")).toHaveFocus();
  for (const name of ["launch-banner.png", "contract-draft.docx"]) {
    expect(getRow(name)).toHaveAttribute("aria-selected", "true");
  }
  expect(q.text("5 selected")).toBeInTheDocument();

  await click(q.checkbox("Select inventory.csv"));
  expect(q.checkbox("Select all files")).toBeChecked();
  expect(q.text("6 selected")).toBeInTheDocument();

  await click(q.button("Clear selection"));
  expect(q.heading("Files")).toBeInTheDocument();
  expect(q.checkbox("Select all files")).not.toBeChecked();
});

test("moves between the cells with the arrow keys", async () => {
  // A click on a column header focuses it and leaves the selection alone.
  await click(q.columnheader("Name"));
  expect(q.columnheader("Name")).toHaveFocus();
  await press.ArrowDown();
  expect(q.rowheader("q3-report.pdf")).toHaveFocus();
  await press.ArrowDown();
  expect(q.rowheader("budget-2027.xlsx")).toHaveFocus();

  // Enter on a cell leaves the row to its checkbox. If Enter toggled the row,
  // Space on the checkbox would toggle it back.
  await press.Enter();
  await press.ArrowLeft();
  expect(q.checkbox("Select budget-2027.xlsx")).toHaveFocus();
  await press.Space();
  expect(getRow("budget-2027.xlsx")).toHaveAttribute("aria-selected", "true");
  expect(q.text("2 selected")).toBeInTheDocument();
});

test("selects all rows and keeps focus in the grid when the selection clears", async () => {
  await click(q.checkbox("Select all files"));
  expect(q.text("6 selected")).toBeInTheDocument();
  await click(q.checkbox("Select all files"));
  expect(q.heading("Files")).toBeInTheDocument();

  // The clear button leaves with the selection, so focus moves to the first
  // item of the grid.
  await click(q.rowheader("budget-2027.xlsx"));
  await click(q.button("Clear selection"));
  expect(q.heading("Files")).toBeInTheDocument();
  expect(q.checkbox("Select all files")).toHaveFocus();

  // A range after clearing doesn't start from the cleared row.
  await click(q.rowheader("launch-banner.png"), { shiftKey: true });
  expect(q.text("1 selected")).toBeInTheDocument();
});

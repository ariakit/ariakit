import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ query, test }) => {
  test("selects rows with clicks, Shift-clicks, and checkboxes", async ({
    page,
    q,
  }) => {
    const grid = query(q.grid("Files"));
    await test
      .expect(q.grid("Files"))
      .toHaveAttribute("aria-multiselectable", "true");
    const selectAll = grid.checkbox("Select all files");
    const rowOf = (name: string) => grid.row(new RegExp(`^Select ${name} `));
    await test.expect(q.text("1 selected")).toBeVisible();
    await test.expect(selectAll).toHaveAttribute("aria-checked", "mixed");

    // A click on the content of a row toggles it like its checkbox.
    await grid.rowheader("budget-2027.xlsx").click();
    await test
      .expect(rowOf("budget-2027.xlsx"))
      .toHaveAttribute("aria-selected", "true");
    await test.expect(grid.checkbox("Select budget-2027.xlsx")).toBeChecked();
    await test.expect(q.text("2 selected")).toBeVisible();

    // Shift selects the rows between the last click and this one, not the text
    // between them.
    await grid.rowheader("team-photo.jpg").click({ modifiers: ["Shift"] });
    // Focus moves to the clicked cell, so the keys act from there.
    await test.expect(grid.rowheader("team-photo.jpg")).toBeFocused();
    for (const name of ["launch-banner.png", "contract-draft.docx"]) {
      await test.expect(rowOf(name)).toHaveAttribute("aria-selected", "true");
    }
    await test.expect(q.text("5 selected")).toBeVisible();
    const selectedText = await page.evaluate(() => getSelection()?.toString());
    test.expect(selectedText).toBe("");

    await grid.checkbox("Select inventory.csv").click();
    await test.expect(selectAll).toBeChecked();
    await test.expect(q.text("6 selected")).toBeVisible();

    await q.button("Clear selection").click();
    await test.expect(q.heading("Files")).toBeVisible();
    await test.expect(selectAll).not.toBeChecked();
  });

  test("doesn't select text on a double click on a row", async ({
    page,
    q,
  }) => {
    const grid = query(q.grid("Files"));
    await grid.rowheader("budget-2027.xlsx").dblclick();
    const selectedText = await page.evaluate(() => getSelection()?.toString());
    test.expect(selectedText).toBe("");
    // Each click toggles the row, so it ends where it started.
    await test
      .expect(grid.row(/^Select budget-2027\.xlsx /))
      .toHaveAttribute("aria-selected", "false");
  });

  test("moves between the cells with the arrow keys", async ({ page, q }) => {
    const grid = query(q.grid("Files"));
    // A click on a column header focuses it and leaves the selection alone.
    await grid.columnheader("Name").click();
    await test.expect(grid.columnheader("Name")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await test.expect(grid.rowheader("q3-report.pdf")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await test.expect(grid.rowheader("budget-2027.xlsx")).toBeFocused();

    // Enter on a cell leaves the row to its checkbox. If Enter toggled the row,
    // Space on the checkbox would toggle it back.
    await page.keyboard.press("Enter");
    await page.keyboard.press("ArrowLeft");
    await test.expect(grid.checkbox("Select budget-2027.xlsx")).toBeFocused();
    await page.keyboard.press("Space");
    await test
      .expect(grid.row(/^Select budget-2027\.xlsx /))
      .toHaveAttribute("aria-selected", "true");
    await test.expect(q.text("2 selected")).toBeVisible();
  });

  test("selects all rows and keeps focus in the grid when the selection clears", async ({
    q,
  }) => {
    const grid = query(q.grid("Files"));
    const selectAll = grid.checkbox("Select all files");
    await selectAll.click();
    await test.expect(q.text("6 selected")).toBeVisible();
    await selectAll.click();
    await test.expect(q.heading("Files")).toBeVisible();

    // The clear button leaves with the selection, so focus moves to the first
    // item of the grid.
    await grid.rowheader("budget-2027.xlsx").click();
    await q.button("Clear selection").click();
    await test.expect(q.heading("Files")).toBeVisible();
    await test.expect(selectAll).toBeFocused();

    // A range after clearing doesn't start from the cleared row.
    await grid.rowheader("launch-banner.png").click({ modifiers: ["Shift"] });
    await test.expect(q.text("1 selected")).toBeVisible();
  });

  test("doesn't scroll when a Shift-click focuses a row at the edge of the page", async ({
    page,
    q,
  }) => {
    // A short page, so the last row is only partly in view.
    await page.setViewportSize({ width: 1024, height: 400 });
    const grid = query(q.grid("Files"));
    const lastCell = grid.rowheader("inventory.csv");
    const box = await lastCell.boundingBox();
    if (!box) throw new Error("The last row has no box");
    test.expect(box.y).toBeLessThan(400);
    test.expect(box.y + box.height).toBeGreaterThan(400);

    // A Shift-click focuses the cell like a press, which doesn't scroll it. The
    // mouse clicks at the point, because a locator click would first scroll the
    // cell into view.
    await page.keyboard.down("Shift");
    await page.mouse.click(box.x + 8, box.y + 4);
    await page.keyboard.up("Shift");
    await test.expect(lastCell).toBeFocused();
    await test.expect(q.text("2 selected")).toBeVisible();
    test.expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
});

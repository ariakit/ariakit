import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { setChecked } from "#app/test-utils/browser.ts";

test("selects rows with their checkboxes and the select-all", async () => {
  const grid = page.getByRole("grid", { name: "Select components" });
  const selectAll = grid.getByRole("checkbox", { name: "Select all rows" });
  // A row's name starts with its checkbox label, then its row header.
  const rowOf = (name: string) =>
    grid.getByRole("row", { name: new RegExp(`^Select ${name} `) });

  await expect.element(selectAll).toHaveAttribute("aria-checked", "mixed");
  await expect
    .element(rowOf("Glider"))
    .toHaveAttribute("aria-selected", "true");
  await expect.element(rowOf("Tabs")).toHaveAttribute("aria-selected", "true");
  await expect
    .element(rowOf("Button"))
    .toHaveAttribute("aria-selected", "false");

  await grid.getByRole("checkbox", { name: "Select Button" }).click();
  await grid.getByRole("checkbox", { name: "Select Table" }).click();
  await expect
    .element(rowOf("Button"))
    .toHaveAttribute("aria-selected", "true");
  await expect.element(selectAll).toBeChecked();

  await selectAll.click();
  for (const name of ["Button", "Glider", "Tabs", "Table"]) {
    await expect.element(rowOf(name)).toHaveAttribute("aria-selected", "false");
  }
  await expect.element(selectAll).not.toBeChecked();
});

test("moves cell focus with the arrow keys", async () => {
  const grid = page.getByRole("article", { name: "Selected rows" });
  grid.getByRole("checkbox", { name: "Select all rows" }).element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(grid.getByRole("rowheader", { name: "Glider" }))
    .toHaveFocus();
  await expect
    .element(grid.getByRole("row", { name: /\bGlider\b/ }))
    .toHaveAttribute("aria-selected", "true");
});

test("moves row focus with the arrow keys", async () => {
  const grid = page.getByRole("article", { name: "Focusable rows" });
  const first = grid.getByRole("row", { name: /^Button / });
  first.element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(first).not.toHaveFocus();
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(first).toHaveFocus();
  await userEvent.keyboard("{End}");
  await expect
    .element(grid.getByRole("row", { name: /^Table / }))
    .toHaveFocus();
});

// Regression fixtures.
// https://github.com/ariakit/ariakit/pull/5240#discussion_r3972228648
test("selects the cell layer row from its checkbox", async () => {
  const fixture = page.getByRole("article", { name: "Table cell layer" });
  await expect
    .element(fixture.getByRole("row"))
    .not.toHaveAttribute("aria-selected", "true");
  await setChecked(fixture.getByRole("checkbox", { name: "Select row" }), true);
  await expect
    .element(fixture.getByRole("row"))
    .toHaveAttribute("aria-selected", "true");
});

// https://github.com/ariakit/ariakit/pull/5240#discussion_r3974212082
test("keeps edited notes with each contributor after reordering and insertion", async () => {
  const fixture = page.getByRole("article", { name: "Table rows" });
  await fixture
    .getByRole("textbox", { name: "Bruno notes" })
    .fill("Ready for review");
  await fixture
    .getByRole("textbox", { name: "Claire notes" })
    .fill("Tests complete");
  await fixture.getByRole("button", { name: "Reverse rows" }).click();

  await expect
    .poll(() =>
      fixture
        .getByRole("cell", { name: /^(Bruno|Claire)$/ })
        .elements()
        .map((element) => element.textContent?.trim().replace(/\s+/g, " ")),
    )
    .toEqual(["Claire", "Bruno"]);
  await expect
    .element(fixture.getByRole("textbox", { name: "Bruno notes" }))
    .toHaveValue("Ready for review");
  await expect
    .element(fixture.getByRole("textbox", { name: "Claire notes" }))
    .toHaveValue("Tests complete");

  await fixture.getByRole("button", { name: "Add contributor" }).click();

  await expect
    .poll(() =>
      fixture
        .getByRole("cell", { name: /^(Bruno|Claire|Irene)$/ })
        .elements()
        .map((element) => element.textContent?.trim().replace(/\s+/g, " ")),
    )
    .toEqual(["Irene", "Claire", "Bruno"]);
  await expect
    .element(fixture.getByRole("textbox", { name: "Irene notes" }))
    .toHaveValue("");
  await expect
    .element(fixture.getByRole("textbox", { name: "Bruno notes" }))
    .toHaveValue("Ready for review");
  await expect
    .element(fixture.getByRole("textbox", { name: "Claire notes" }))
    .toHaveValue("Tests complete");
});

// https://github.com/ariakit/ariakit/pull/5240#discussion_r3974212082
test("renders column cells without the reserved row metadata", async () => {
  const table = page.getByRole("table", { name: "Team hours" });
  await expect
    .poll(() =>
      table
        .getByRole("columnheader")
        .elements()
        .map((element) => element.textContent?.trim().replace(/\s+/g, " ")),
    )
    .toEqual(["Contributor", "Hours", "Notes"]);
  await expect
    .element(table.getByRole("row", { name: /^Bruno / }).getByRole("cell"))
    .toHaveLength(3);
  await expect
    .element(table.getByRole("row", { name: /^Claire / }).getByRole("cell"))
    .toHaveLength(3);
  await expect
    .element(table.getByRole("rowheader", { name: "Total" }))
    .toHaveAttribute("scope", "row");
  await expect
    .element(table.getByRole("row", { name: /^Total / }).getByRole("cell"))
    .toHaveLength(2);
});

// https://github.com/ariakit/ariakit/pull/5240#discussion_r3974552570
test("keeps missing hours under their header when adding a contributor", async () => {
  const fixture = page.getByRole("article", { name: "Table rows" });
  await fixture.getByRole("button", { name: "Add contributor" }).click();

  const cells = fixture
    .getByRole("row", { name: /^Irene\b/ })
    .getByRole("cell");
  await expect.element(cells).toHaveLength(3);
  await expect.element(cells.nth(0)).toHaveTextContent("Irene");
  await expect.element(cells.nth(1)).toBeEmptyDOMElement();
  await expect
    .element(cells.nth(2).getByRole("textbox", { name: "Irene notes" }))
    .toHaveValue("");
});

// Explicit zero must not share an identity with an unkeyed row at index zero.
test("keeps keyed row edits when unkeyed rows change position", async () => {
  const fixture = page.getByRole("article", { name: "Mixed row keys" });
  await fixture
    .getByRole("textbox", { name: "Assigned task notes" })
    .fill("Ready to assign");
  await fixture.getByRole("button", { name: "Reverse task rows" }).click();

  await expect
    .poll(() =>
      fixture
        .getByRole("cell", { name: /^(Draft|Assigned) task$/ })
        .elements()
        .map((element) => element.textContent?.trim().replace(/\s+/g, " ")),
    )
    .toEqual(["Assigned task", "Draft task"]);
  await expect
    .element(fixture.getByRole("textbox", { name: "Assigned task notes" }))
    .toHaveValue("Ready to assign");
  await expect
    .element(fixture.getByRole("textbox", { name: "Draft task notes" }))
    .toHaveValue("Draft");
});

// A declarative value that is an element other than a TableCell is the cell's
// content. It used to be cloned as the cell itself, which put it in the row
// beside the cells, with the column props on it.
test("renders element values inside the cells of their columns", async () => {
  const table = page.getByRole("table", { name: "Element values" });
  const row = table.getByRole("row", { name: /^Bruno / });
  await expect
    .element(row.getByRole("rowheader", { name: "Bruno" }))
    .toBeVisible();
  const cells = row.getByRole("cell");
  await expect.element(cells).toHaveLength(2);
  await expect.element(cells.nth(0)).toHaveTextContent("Active");
  await expect
    .element(cells.nth(1).getByRole("button", { name: "Edit Bruno" }))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/7481
test("names declarative and composed tables with native captions", async () => {
  for (const title of ["Declarative rows", "Composed parts"]) {
    const table = page.getByRole("article", { name: title }).getByRole("table");
    const caption = table.getByRole("caption");
    await expect.element(caption).toBeVisible();
    await expect
      .element(table)
      .toHaveAccessibleName(caption.element().textContent ?? "");
    expect(table.element().firstElementChild).toBe(caption.element());
  }
});

// https://github.com/ariakit/ariakit/issues/7481
test("supports optional caption parts before declarative and appended rows", async () => {
  const fixture = page.getByRole("article", { name: "Caption options" });
  const table = fixture.getByRole("table");
  for (const format of ["Text", "Props", "Element", "Zero", "Hidden"]) {
    await fixture.getByRole("button", { name: format }).click();
    if (format === "Hidden") {
      await expect.element(table.getByRole("caption")).not.toBeInTheDocument();
    } else {
      await expect
        .element(table)
        .toHaveAccessibleName(format === "Zero" ? "0" : "Component inventory");
      expect(table.element().firstElementChild).toBe(
        table.getByRole("caption").element(),
      );
    }
    await expect.element(table.getByRole("row")).toHaveLength(2);
    expect(
      table
        .getByRole("cell")
        .elements()
        .map((cell) => cell.textContent),
    ).toEqual(["Button", "Covered", "Tabs", "Expanded"]);
  }
});

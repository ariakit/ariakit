import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const select = page.getByRole("combobox", { name: "Position" });
const grid = page.getByRole("grid");
const topLeft = page.getByRole("gridcell", { name: "Top Left" });
const topCenter = page.getByRole("gridcell", { name: "Top Center" });

// examples/select-grid/test.ts
test("uses the center as the default value", async () => {
  await expect.element(select).toMatchTextContent("Center");
  await select.click();
  await expect.element(grid).toBeVisible();
  await expectActiveDescendant(page.getByRole("gridcell", { name: "Center" }));
});

// examples/select-grid/test.ts
test("changes an expanded value with the keyboard", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await userEvent.keyboard("{ArrowUp}");
  await expectActiveDescendant(topCenter);
  await userEvent.keyboard("{ArrowLeft}");
  await expectActiveDescendant(topLeft);
  await userEvent.keyboard("{End}");
  await expectActiveDescendant(
    page.getByRole("gridcell", { name: "Top Right" }),
  );
  await userEvent.keyboard("{Control>}{End}{/Control}");
  await expectActiveDescendant(
    page.getByRole("gridcell", { name: "Bottom Right" }),
  );
  await userEvent.keyboard("{Home}");
  await expectActiveDescendant(
    page.getByRole("gridcell", { name: "Bottom Left" }),
  );
  await userEvent.keyboard("{Control>}{Home}{/Control}");
  await expectActiveDescendant(topLeft);
  await userEvent.keyboard("tt");
  await expectActiveDescendant(
    page.getByRole("gridcell", { name: "Top Right" }),
  );
  await userEvent.keyboard("{Escape}");
  await expect.element(grid).not.toBeInTheDocument();
  await expect.element(select).toMatchTextContent("Center");
  await userEvent.keyboard(" ");
  await userEvent.keyboard("top right");
  await userEvent.keyboard("{Enter}");
  await expect.element(select).toMatchTextContent("Top Right");
});

// examples/select-grid/test.ts
test("changes a collapsed value with the keyboard", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(grid).not.toBeInTheDocument();
  await expect.element(select).toMatchTextContent("Bottom Center");
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(select).toMatchTextContent("Bottom Left");
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(select).toMatchTextContent("Center Left");
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(select).toMatchTextContent("Top Left");
  await userEvent.keyboard("cc");
  await expect.element(select).toMatchTextContent("Center");
  // Start a new search after the 500ms typeahead buffer expires.
  await new Promise((resolve) => setTimeout(resolve, 600));
  await userEvent.keyboard("bbb");
  await expect.element(select).toMatchTextContent("Bottom Right");
  await userEvent.keyboard("{Enter}");
  await expect.element(grid).toBeVisible();
  await expectActiveDescendant(
    page.getByRole("gridcell", { name: "Bottom Right" }),
  );
});

// examples/select-grid/test.ts
test("changes the value on hover", async () => {
  await select.click();
  await topLeft.hover();
  await expectActiveDescendant(topLeft);
  await expect.element(select).toMatchTextContent("Top Left");
  await topCenter.hover();
  await expectActiveDescendant(topCenter);
  await expect.element(select).toMatchTextContent("Top Center");
  await userEvent.pointer({ coords: { x: 8, y: 8 } });
  await expectActiveDescendant(topCenter);
  await userEvent.pointer({ coords: { x: 8, y: 8 }, keys: "[MouseLeft]" });
  await expect.element(grid).not.toBeInTheDocument();
  await expect.element(select).toMatchTextContent("Top Center");
});

// examples/select-grid/test.ts
test("keeps the moved value when tabbing out", async () => {
  const target = document.createElement("div");
  target.tabIndex = 0;
  document.body.append(target);

  await select.click();
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.tab();
  await expect.element(grid).not.toBeInTheDocument();
  await expect.element(select).toMatchTextContent("Bottom Center");

  target.remove();
});

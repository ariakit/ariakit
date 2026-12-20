import { beforeEach, describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

describe.each([
  [
    "public-select-combobox",
    "Provider searchable favorite fruit",
    "Search provider foods",
  ],
  [
    "public-select-combobox-store",
    "Store searchable favorite fruit",
    "Search store foods",
  ],
])("%s", (caseName, label, searchName) => {
  beforeEach(async () => {
    await page.getByRole("button", { name: `Show ${caseName}` }).click();
  });

  // examples/select-combobox/test.ts examples/select-combobox-store/test.ts
  test("filters and selects through the combined stores", async () => {
    const select = page.getByRole("combobox", { name: label });
    await select.click();
    await expect
      .element(page.getByRole("combobox", { name: searchName }))
      .toHaveFocus();
    await userEvent.keyboard("gr");
    await expectActiveDescendant(page.getByRole("option", { name: "Grape" }));
    await userEvent.keyboard("{Enter}");
    await expect.element(select).toMatchTextContent("Grape");
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("public-select-combobox-virtualized", () => {
  beforeEach(async () => {
    await page
      .getByRole("button", { name: "Show public-select-combobox-virtualized" })
      .click();
  });

  // examples/select-combobox-virtualized/index.react.tsx
  test("selects a filtered item rendered by SelectRenderer", async () => {
    const select = page.getByRole("combobox", {
      name: "Virtualized legacy country",
    });
    await select.click();
    await userEvent.keyboard("jama");
    await page.getByRole("option", { name: "Jamaica" }).click();
    await expect.element(select).toMatchTextContent("Jamaica");
  });
});

describe.each([
  ["public-select-combobox-tab", "Legacy select with combobox and tab", true],
  [
    "public-select-combobox-tab-manual",
    "Legacy select with combobox and manual tab",
    false,
  ],
])("%s", (caseName, label, selectOnMove) => {
  beforeEach(async () => {
    await page.getByRole("button", { name: `Show ${caseName}` }).click();
  });

  // examples/select-combobox-tab/test.ts
  // examples/select-combobox-tab-various/test.ts
  test("composes Select, Combobox, and tabbed option lists", async () => {
    await page.getByRole("combobox", { name: label }).click();
    await expect
      .element(page.getByRole("tab", { name: "Branches" }))
      .toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowRight}");
    await expectActiveDescendant(page.getByRole("tab", { name: "Tags" }));
    await expect
      .element(page.getByRole("tab", { name: "Tags" }))
      .toHaveAttribute("aria-selected", selectOnMove ? "true" : "false");
    if (!selectOnMove) await userEvent.keyboard("{Enter}");
    await expect
      .element(page.getByRole("tab", { name: "Tags" }))
      .toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowDown}");
    await page.getByRole("option", { name: "v18.2.0" }).click();
    await expect
      .element(page.getByRole("combobox", { name: label }))
      .toMatchTextContent("v18.2.0");
  });
});

describe("public-select-combobox-focus-within", () => {
  beforeEach(async () => {
    await page
      .getByRole("button", { name: "Show public-select-combobox-focus-within" })
      .click();
  });

  // examples/select-combobox-focus-within/test.ts
  test("tracks popover focus and exposes the cancel control", async () => {
    await page
      .getByRole("combobox", { name: "Focus-within favorite fruit" })
      .click();
    await expect.element(page.getByRole("group")).toHaveClass("focus-within");
    await expect
      .element(page.getByRole("button", { name: "Clear input" }))
      .toHaveAttribute("data-visible");
    await userEvent.keyboard("ba");
    await expectActiveDescendant(page.getByRole("option", { name: "Banana" }));
    await page.getByRole("button", { name: "Clear input" }).click();
    await expect
      .element(
        page.getByRole("combobox", { name: "Search focus-within foods" }),
      )
      .toHaveValue("");
  });
});

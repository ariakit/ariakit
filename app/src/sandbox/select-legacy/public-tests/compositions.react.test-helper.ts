import { beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

describe("public-select-menu-default-open", () => {
  beforeEach(async () => {
    await page
      .getByRole("button", { name: "Show public-select-menu-default-open" })
      .click();
  });

  // examples/select-menu-default-open/test.ts
  test("opens a newly added Select filter and commits its value", async () => {
    await page.getByRole("button", { name: "Filters (0)" }).click();
    await page.getByRole("menuitem", { name: "Language" }).click();
    await expect
      .element(page.getByRole("combobox", { name: "Language filter" }))
      .toHaveAttribute("aria-expanded", "true");
    await page.getByRole("option", { name: "French" }).click();
    await expect
      .element(page.getByRole("combobox", { name: "Language filter" }))
      .toMatchTextContent("French");
  });
});

describe("public-toolbar-select", () => {
  beforeEach(async () => {
    await page
      .getByRole("button", { name: "Show public-toolbar-select" })
      .click();
  });

  // examples/toolbar-select/test.ts
  test("participates in toolbar navigation and selects an option", async () => {
    page.getByRole("button", { name: "Bold" }).element().focus();
    await expect
      .element(page.getByRole("button", { name: "Bold" }))
      .toHaveFocus();
    await userEvent.keyboard("{End}");
    const select = page.getByRole("combobox", {
      name: "Legacy text alignment",
    });
    await expect.element(select).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{Enter}");
    await expect.element(select).toMatchTextContent("Align Center");
  });
});

describe("public-form-select", () => {
  beforeEach(async () => {
    await page.getByRole("button", { name: "Show public-form-select" }).click();
  });

  // examples/form-select/test.ts
  test("integrates a composed legacy Select with Form state", async () => {
    using alert = vi.spyOn(window, "alert").mockImplementation(() => {});
    await userEvent.type(
      page.getByRole("textbox", { name: "Legacy name" }),
      "John",
    );
    await page.getByRole("combobox", { name: "Legacy favorite fruit" }).click();
    await page.getByRole("option", { name: "Banana" }).click();
    await page
      .getByRole("button", { name: "Submit legacy custom form" })
      .click();
    expect(alert).toHaveBeenCalledWith(
      JSON.stringify({ name: "John", fruit: "Banana" }),
    );
  });
});

describe.each([
  ["public-combobox-multiple-select", "Provider multiple legacy fruits"],
  ["public-combobox-multiple-store", "Store multiple legacy fruits"],
])("%s", (caseName, label) => {
  beforeEach(async () => {
    await page.getByRole("button", { name: `Show ${caseName}` }).click();
  });

  // examples/combobox-multiple-select/combobox-multiple.tsx
  // examples/combobox-multiple-store/combobox-multiple.tsx
  test("combines ComboboxItem with multi-selectable SelectItem state", async () => {
    await page.getByRole("combobox", { name: label }).click();
    await expect
      .element(page.getByRole("option", { name: "Apple" }))
      .toHaveAttribute("aria-selected", "true");
    await page.getByRole("option", { name: "Banana" }).click();
    await expect
      .element(page.getByRole("option", { name: "Banana" }))
      .toHaveAttribute("aria-selected", "true");
    await expect.element(page.getByRole("listbox")).toBeVisible();
  });
});

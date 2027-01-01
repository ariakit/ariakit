import { beforeEach, describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const SIMPLE = "Simple";
const WITH_TABS = "With Tabs";
const WITH_TABS_2_COLUMNS = "With Tabs (2 columns)";
const WITH_TABS_3_COLUMNS = "With Tabs (3 columns)";

const LABELS = [SIMPLE, WITH_TABS, WITH_TABS_2_COLUMNS, WITH_TABS_3_COLUMNS];

const TABS = [WITH_TABS, WITH_TABS_2_COLUMNS, WITH_TABS_3_COLUMNS];

const GRIDS = [WITH_TABS_2_COLUMNS, WITH_TABS_3_COLUMNS];

describe.each(LABELS)("%s", (label) => {
  beforeEach(async () => {
    await page.getByRole("button", { name: label }).click();
    await expect
      .element(page.getByRole("dialog", { name: "Command Menu" }))
      .toBeVisible();
  });

  // https://github.com/ariakit/ariakit/issues/8928
  test("open command menu when button is clicked and focus on the first option", async () => {
    const firstOption = page.getByRole("option", { name: "Getting Started" });
    await expectActiveDescendant(firstOption);
    await expect.element(firstOption).toHaveAttribute("data-active-item");
    await expect.element(firstOption).not.toHaveAttribute("data-focus-visible");
  });

  test("close command menu when Escape key is pressed", async () => {
    await userEvent.keyboard("{Escape}");
    await expect
      .element(page.getByRole("dialog", { name: "Command Menu" }))
      .not.toBeInTheDocument();
  });

  test("close command menu when clicking outside", async () => {
    await userEvent.pointer({ coords: { x: 8, y: 8 }, keys: "[MouseLeft]" });
    await expect
      .element(page.getByRole("dialog", { name: "Command Menu" }))
      .not.toBeInTheDocument();
  });

  test("close command menu when clicking on the esc button", async () => {
    await page.getByRole("button", { name: "Esc" }).click();
    await expect
      .element(page.getByRole("dialog", { name: "Command Menu" }))
      .not.toBeInTheDocument();
  });

  test("filter options when typing", async () => {
    await userEvent.keyboard("but");
    await expect.element(page.getByRole("option")).toHaveLength(5);
    const firstOption = page.getByRole("option", { name: "Button" });
    await expectActiveDescendant(firstOption);
    await expect.element(firstOption).toHaveAttribute("data-active-item");
    await expect.element(firstOption).toHaveAttribute("data-focus-visible");
  });

  test("closing and reopening the command menu should reset filter", async () => {
    const option = page.getByRole("option");

    const initialLength = option.length;
    await userEvent.keyboard("but");
    await expect.poll(() => option.length).toBeLessThan(initialLength);
    await userEvent.keyboard("{Escape}");
    await page.getByRole("button", { name: label }).click();
    await expect.element(option).toHaveLength(initialLength);
    await expect.element(page.getByRole("combobox")).toHaveValue("");
  });
});

describe.each(TABS)("Tabs - %s", (label) => {
  beforeEach(async () => {
    await page.getByRole("button", { name: label }).click();
    await expect
      .element(page.getByRole("dialog", { name: "Command Menu" }))
      .toBeVisible();
  });

  test("the first tab is selected by default", async () => {
    await expect
      .element(page.getByRole("tab", { name: /^All/ }))
      .toHaveAttribute("aria-selected", "true");
    await expect
      .element(page.getByRole("tab", { name: /^All/ }))
      .not.toHaveAttribute("data-active-item");
    await expect
      .element(page.getByRole("tabpanel", { name: /^All/ }))
      .toBeVisible();
  });

  test("pressing Tab key should select tabs", async () => {
    await userEvent.tab();
    await expect
      .element(page.getByRole("tab", { name: /^All/ }))
      .toHaveAttribute("aria-selected", "false");
    await expect
      .element(page.getByRole("tabpanel", { name: /^All/ }))
      .not.toBeInTheDocument();
    await expect
      .element(page.getByRole("tab", { name: /^Guide/ }))
      .toHaveAttribute("aria-selected", "true");
    await expect
      .element(page.getByRole("tab", { name: /^Guide/ }))
      .toHaveAttribute("data-active-item");
    await expect
      .element(page.getByRole("tabpanel", { name: /^Guide/ }))
      .toBeVisible();

    await userEvent.tab();
    await expect
      .element(page.getByRole("tab", { name: /^Guide/ }))
      .toHaveAttribute("aria-selected", "false");
    await expect
      .element(page.getByRole("tabpanel", { name: /^Guide/ }))
      .not.toBeInTheDocument();
    await expect
      .element(page.getByRole("tab", { name: /^Components/ }))
      .toHaveAttribute("aria-selected", "true");
    await expect
      .element(page.getByRole("tab", { name: /^Components/ }))
      .toHaveAttribute("data-active-item");
    await expect
      .element(page.getByRole("tabpanel", { name: /^Components/ }))
      .toBeVisible();

    await userEvent.tab({ shift: true });
    await expect
      .element(page.getByRole("tab", { name: /^Components/ }))
      .toHaveAttribute("aria-selected", "false");
    await expect
      .element(page.getByRole("tabpanel", { name: /^Components/ }))
      .not.toBeInTheDocument();
    await expect
      .element(page.getByRole("tab", { name: /^Guide/ }))
      .toHaveAttribute("aria-selected", "true");
    await expect
      .element(page.getByRole("tab", { name: /^Guide/ }))
      .toHaveAttribute("data-active-item");
    await expect
      .element(page.getByRole("tabpanel", { name: /^Guide/ }))
      .toBeVisible();
  });

  test("pressing Tab key past the last tab should move focus to the Esc button", async () => {
    const button = page.getByRole("button", { name: "Esc" });

    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await expect.element(button).toHaveFocus();
    await expect.element(button).toHaveAttribute("data-focus-visible");
    expect(
      document.activeElement?.getAttribute("aria-activedescendant"),
    ).not.toBe(page.getByRole("tab", { name: /^Examples/ }).element().id);
    await expect
      .element(page.getByRole("tab", { name: /^Examples/ }))
      .toHaveAttribute("aria-selected", "true");
    await expect
      .element(page.getByRole("tab", { name: /^Examples/ }))
      .toHaveAttribute("data-active-item");
    await expect
      .element(page.getByRole("tab", { name: /^Examples/ }))
      .not.toHaveAttribute("data-focus-visible");
    await expect
      .element(page.getByRole("tabpanel", { name: /^Examples/ }))
      .toBeVisible();

    await userEvent.tab({ shift: true });
    await expect.element(button).not.toHaveFocus();
    await expect.element(button).not.toHaveAttribute("data-focus-visible");
    await expectActiveDescendant(page.getByRole("tab", { name: /^Examples/ }));
    await expect
      .element(page.getByRole("tab", { name: /^Examples/ }))
      .toHaveAttribute("aria-selected", "true");
    await expect
      .element(page.getByRole("tab", { name: /^Examples/ }))
      .toHaveAttribute("data-active-item");
    await expect
      .element(page.getByRole("tab", { name: /^Examples/ }))
      .toHaveAttribute("data-focus-visible");
    await expect
      .element(page.getByRole("tabpanel", { name: /^Examples/ }))
      .toBeVisible();
  });

  test("change tabs with arrow keys after pressing Tab key", async () => {
    await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}");
    await expect
      .element(page.getByRole("tab", { name: /^Guide/ }))
      .toHaveAttribute("aria-selected", "false");
    await expect
      .element(page.getByRole("tabpanel", { name: /^Guide/ }))
      .not.toBeInTheDocument();
    await expect
      .element(page.getByRole("tab", { name: /^Components/ }))
      .toHaveAttribute("aria-selected", "true");
    await expect
      .element(page.getByRole("tab", { name: /^Components/ }))
      .toHaveAttribute("data-active-item");
    await expect
      .element(page.getByRole("tabpanel", { name: /^Components/ }))
      .toBeVisible();
    await userEvent.keyboard("{ArrowLeft}");
    await expect
      .element(page.getByRole("tab", { name: /^Components/ }))
      .toHaveAttribute("aria-selected", "false");
    await expect
      .element(page.getByRole("tabpanel", { name: /^Components/ }))
      .not.toBeInTheDocument();
    await expect
      .element(page.getByRole("tab", { name: /^Guide/ }))
      .toHaveAttribute("aria-selected", "true");
    await expect
      .element(page.getByRole("tab", { name: /^Guide/ }))
      .toHaveAttribute("data-active-item");
    await expect
      .element(page.getByRole("tabpanel", { name: /^Guide/ }))
      .toBeVisible();
  });
});

describe.each(GRIDS)("Grids - %s", (label) => {
  beforeEach(async () => {
    await page.getByRole("button", { name: label }).click();
    await expect
      .element(page.getByRole("dialog", { name: "Command Menu" }))
      .toBeVisible();
  });

  test("pressing arrow keys moves focus between grid items and tabs", async () => {
    await userEvent.keyboard("{ArrowRight}");
    const secondOption = page.getByRole("option", { name: "Styling" });
    await expectActiveDescendant(secondOption);
    await expect.element(secondOption).toHaveAttribute("data-active-item");
    await expect.element(secondOption).toHaveAttribute("data-focus-visible");
    await userEvent.keyboard("{ArrowUp}");
    expect(
      document.activeElement?.getAttribute("aria-activedescendant"),
    ).not.toBe(secondOption.element().id);
    await expect.element(secondOption).not.toHaveAttribute("data-active-item");
    await expect
      .element(secondOption)
      .not.toHaveAttribute("data-focus-visible");
    await expectActiveDescendant(page.getByRole("tab", { name: /^All/ }));
    await expect
      .element(page.getByRole("tab", { name: /^All/ }))
      .toHaveAttribute("aria-selected", "true");
    await expect
      .element(page.getByRole("tab", { name: /^All/ }))
      .toHaveAttribute("data-active-item");
    await expect
      .element(page.getByRole("tab", { name: /^All/ }))
      .toHaveAttribute("data-focus-visible");
  });

  test("move horizontally to wrap lines", async () => {
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("{ArrowRight}");
    const option = page.getByRole("option", { name: "Component providers" });
    await expectActiveDescendant(option);
    await expect.element(option).toHaveAttribute("data-active-item");
    await expect.element(option).toHaveAttribute("data-focus-visible");
    await userEvent.keyboard("{ArrowUp}");
    await userEvent.keyboard("{ArrowUp}");
    expect(
      document.activeElement?.getAttribute("aria-activedescendant"),
    ).not.toBe(option.element().id);
    await expect.element(option).not.toHaveAttribute("data-active-item");
    await expect.element(option).not.toHaveAttribute("data-focus-visible");
    await expectActiveDescendant(page.getByRole("tab", { name: /^All/ }));
    await expect
      .element(page.getByRole("tab", { name: /^All/ }))
      .toHaveAttribute("aria-selected", "true");
    await expect
      .element(page.getByRole("tab", { name: /^All/ }))
      .toHaveAttribute("data-active-item");
    await expect
      .element(page.getByRole("tab", { name: /^All/ }))
      .toHaveAttribute("data-focus-visible");
  });

  test("focusShift", async () => {
    await userEvent.keyboard("ert");
    await expect.element(page.getByRole("option")).toHaveLength(8);
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{ArrowDown}");
    // The filtered Examples group has seven options. The last row contains just
    // the Navigation Menubar, one row farther down in the two-column grid.
    if (label === WITH_TABS_2_COLUMNS) {
      await userEvent.keyboard("{ArrowDown}");
    }
    await expectActiveDescendant(
      page.getByRole("option", { name: "Navigation Menubar" }),
    );
  });
});

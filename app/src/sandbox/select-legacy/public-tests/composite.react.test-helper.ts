import { beforeEach, describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

describe.each([
  ["public-select-animated", "Animated favorite fruit"],
  ["public-select-animated-store", "Animated store favorite fruit"],
])("%s", (caseName, label) => {
  beforeEach(async () => {
    await page.getByRole("button", { name: `Show ${caseName}` }).click();
  });

  // examples/select-animated/test-browser.ts
  // examples/select-animated-store/test-browser.ts
  test("preserves selection across animated show and hide", async () => {
    const select = page.getByRole("combobox", { name: label });
    await select.click();
    await expect
      .element(page.getByRole("option", { name: "Apple" }))
      .toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{Enter}");
    await expect.element(select).toMatchTextContent("Banana");
    await select.click();
    await expect
      .element(page.getByRole("option", { name: "Banana" }))
      .toHaveAttribute("aria-selected", "true");
  });
});

describe.each([
  ["public-select-grid", "Controlled grid position"],
  ["public-select-grid-store", "Store grid position"],
])("%s", (caseName, label) => {
  beforeEach(async () => {
    await page.getByRole("button", { name: `Show ${caseName}` }).click();
  });

  // examples/select-grid/test.ts examples/select-grid-store/test.ts
  test("moves through the two-dimensional Select composite", async () => {
    const select = page.getByRole("combobox", { name: label });
    await expect.element(select).toMatchTextContent("Center");
    await select.click();
    await expectActiveDescendant(
      page.getByRole("gridcell", { name: "Center" }),
    );
    await userEvent.keyboard("{ArrowUp}");
    await expectActiveDescendant(
      page.getByRole("gridcell", { name: "Top Center" }),
    );
    await userEvent.keyboard("{ArrowLeft}");
    await expectActiveDescendant(
      page.getByRole("gridcell", { name: "Top Left" }),
    );
    await userEvent.keyboard("{Enter}");
    await expect.element(select).toMatchTextContent("Top Left");
  });
});

describe("public-select-group", () => {
  beforeEach(async () => {
    await page
      .getByRole("button", { name: "Show public-select-group" })
      .click();
  });

  // examples/select-group/test.ts
  test("moves focus out of an option when hovering a group label", async () => {
    await page.getByRole("combobox", { name: "Grouped favorite food" }).click();
    await page.getByRole("option", { name: "Banana" }).hover();
    await expectActiveDescendant(page.getByRole("option", { name: "Banana" }));
    await page.getByText("Dairy").hover();
    await expect
      .element(page.getByRole("option", { name: "Banana" }))
      .not.toHaveFocus();
    await expect
      .element(page.getByRole("listbox"))
      .not.toHaveAttribute("aria-activedescendant");
    await expect.element(page.getByRole("listbox")).toHaveFocus();
  });
});

describe("public-select-item-custom", () => {
  beforeEach(async () => {
    await page
      .getByRole("button", { name: "Show public-select-item-custom" })
      .click();
  });

  // examples/select-item-custom/test.ts
  test("renders custom values and restores a moved value on escape", async () => {
    const select = page.getByRole("combobox", { name: "Legacy account" });
    await expect.element(select).toMatchTextContent("John Doe");
    await select.click();
    await userEvent.keyboard("{ArrowUp}");
    await expect.element(select).toMatchTextContent("Jane Doe");
    await userEvent.keyboard("{Escape}");
    await expect.element(select).toMatchTextContent("John Doe");
  });
});

describe("public-select-collapsed-hover", () => {
  beforeEach(async () => {
    await page
      .getByRole("button", { name: "Show public-select-collapsed-hover" })
      .click();
  });

  // https://github.com/ariakit/ariakit/issues/7120
  // The authored focusOnHover callback moves the composite from inside the
  // predicate. While the select is collapsed, the callback must not run at all,
  // or the move would still activate the item, commit its value, and steal
  // focus from the unrelated control.
  test("a side-effectful focusOnHover callback does nothing on a collapsed list", async () => {
    const select = page.getByRole("combobox", {
      name: "Collapsed hover fruit",
    });
    const grape = page.getByRole("option", { name: "Grape" });
    const other = page.getByRole("button", {
      name: "Collapsed hover other control",
    });

    await other.click();
    await expect.element(other).toHaveFocus();

    // `hover` settles the DOM before resolving, so the assertions below run
    // after any activation the mousemove handler committed.
    await grape.hover();

    await expect.element(select).toHaveAttribute("aria-expanded", "false");
    await expect.element(grape).not.toHaveAttribute("data-active-item");
    await expect.element(select).toMatchTextContent("Apple");
    await expect.element(other).toHaveFocus();
  });

  // https://github.com/ariakit/ariakit/issues/7120
  // The gate is about the closed list: the same side-effectful callback keeps
  // working once the select opens.
  test("the same callback activates the option once the select opens", async () => {
    const select = page.getByRole("combobox", {
      name: "Collapsed hover fruit",
    });
    const grape = page.getByRole("option", { name: "Grape" });

    await select.click();
    await expect.element(select).toHaveAttribute("aria-expanded", "true");

    await grape.hover();

    await expect.element(grape).toHaveAttribute("data-active-item");
  });
});

describe("public-select-hide-on-hover", () => {
  beforeEach(async () => {
    await page
      .getByRole("button", { name: "Show public-select-hide-on-hover" })
      .click();
  });

  // https://github.com/ariakit/ariakit/pull/7121#discussion_r3780074062
  // The authored callback closes the select and returns true. Built-in
  // activation must still stop, or the hovered item would become active in the
  // just-collapsed list.
  test("built-in activation stops when the callback closes the select", async () => {
    const select = page.getByRole("combobox", { name: "Hide-on-hover fruit" });
    const grape = page.getByRole("option", { name: "Grape" });

    await select.click();
    await expect.element(select).toHaveAttribute("aria-expanded", "true");

    // `hover` settles the DOM before resolving, so the assertions below run
    // after any activation the mousemove handler committed.
    await grape.hover();

    await expect.element(select).toHaveAttribute("aria-expanded", "false");
    await expect.element(grape).not.toHaveAttribute("data-active-item");
    await expect
      .element(page.getByRole("option", { name: "Apple" }))
      .toHaveAttribute("data-active-item");
  });
});

describe("public-select-listbox", () => {
  beforeEach(async () => {
    await page
      .getByRole("button", { name: "Show public-select-listbox" })
      .click();
  });

  // examples/select-listbox/test.ts
  test("focuses the persistent listbox", async () => {
    page.getByRole("listbox").element().focus();
    await expect.element(page.getByRole("listbox")).toHaveFocus();
    await expect
      .element(page.getByRole("option", { name: "Apple" }))
      .not.toHaveFocus();
    await expect
      .element(page.getByRole("listbox"))
      .not.toHaveAttribute("aria-activedescendant");
  });

  test("moves through items with arrow keys", async () => {
    page.getByRole("listbox").element().focus();
    await userEvent.keyboard("{ArrowDown}");
    await expectActiveDescendant(page.getByRole("option", { name: "Apple" }));
    await expect
      .element(page.getByRole("option", { name: "Apple" }))
      .toHaveAttribute("data-active-item");
    await expect
      .element(page.getByRole("option", { name: "Apple" }))
      .toHaveAttribute("data-focus-visible");
    await expect
      .element(page.getByRole("option", { name: "Apple" }))
      .toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowDown}");
    await expectActiveDescendant(page.getByRole("option", { name: "Banana" }));
    await expect
      .element(page.getByRole("option", { name: "Banana" }))
      .toHaveAttribute("data-active-item");
    await expect
      .element(page.getByRole("option", { name: "Banana" }))
      .toHaveAttribute("data-focus-visible");
    await expect
      .element(page.getByRole("option", { name: "Banana" }))
      .toHaveAttribute("aria-selected", "false");
  });

  test("moves with arrow keys after clicking an item", async () => {
    await page.getByRole("option", { name: "Apple" }).click();
    await expect.element(page.getByRole("listbox")).toHaveFocus();
    await expectActiveDescendant(page.getByRole("option", { name: "Apple" }));
    await expect
      .element(page.getByRole("option", { name: "Apple" }))
      .toHaveAttribute("data-active-item");
    await expect
      .element(page.getByRole("option", { name: "Apple" }))
      .not.toHaveAttribute("data-focus-visible");
    await userEvent.keyboard("{ArrowDown}");
    await expectActiveDescendant(page.getByRole("option", { name: "Banana" }));
    await expect
      .element(page.getByRole("option", { name: "Banana" }))
      .toHaveAttribute("data-active-item");
    await expect
      .element(page.getByRole("option", { name: "Banana" }))
      .toHaveAttribute("data-focus-visible");
  });

  test("selects items with the keyboard", async () => {
    page.getByRole("listbox").element().focus();
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByRole("listbox")).toHaveFocus();
    await expectActiveDescendant(page.getByRole("option", { name: "Orange" }));
    await expect
      .element(page.getByRole("option", { name: "Orange" }))
      .toHaveAttribute("data-active-item");
    await expect
      .element(page.getByRole("option", { name: "Orange" }))
      .toHaveAttribute("data-focus-visible");
    await expect
      .element(page.getByRole("option", { name: "Orange" }))
      .toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{Home}");
    await userEvent.keyboard(" ");
    await expectActiveDescendant(page.getByRole("option", { name: "Apple" }));
    await expect
      .element(page.getByRole("option", { name: "Apple" }))
      .toHaveAttribute("data-active-item");
    await expect
      .element(page.getByRole("option", { name: "Apple" }))
      .toHaveAttribute("data-focus-visible");
    await expect
      .element(page.getByRole("option", { name: "Apple" }))
      .toHaveAttribute("aria-selected", "true");
  });
});

import { createElement } from "react";
import type { ReactElement } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, onTestFinished, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { FruitList, LateFruitList } from "./index.react.tsx";

// Strict Mode is off because it renders each component twice.
const meta = { strictMode: false };

/** Adds the HTML from the server to the page, and returns how to hydrate it. */
function renderFromServer(element: ReactElement) {
  // React 18 logs an error for each layout effect on the server.
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  onTestFinished(() => consoleError.mockRestore());
  const container = document.createElement("div");
  container.innerHTML = renderToString(element);
  document.body.append(container);
  onTestFinished(() => container.remove());
  consoleError.mockClear();
  const hydrate = () => {
    const root = hydrateRoot(container, element);
    onTestFinished(() => root.unmount());
  };
  return { hydrate, consoleError };
}

test(
  "does not render the menu items again after they mount",
  { meta },
  async () => {
    await page.getByRole("button", { name: "Edit" }).click();
    await expect.element(page.getByRole("menu")).toHaveFocus();
    // A second render would come in a later frame.
    await flushFrames();
    await expect
      .element(
        page.getByRole("status", { name: "Menu item renders after mount" }),
      )
      .toHaveTextContent("0");
    const item = page.getByRole("menuitem", { name: "Undo" });
    await expect.element(item).toHaveAttribute("tabindex", "-1");
  },
);

test(
  "does not render the select items again after they mount",
  { meta },
  async () => {
    await page.getByRole("combobox", { name: "Fruit" }).click();
    await expect.element(page.getByRole("listbox")).toHaveFocus();
    // A second render would come in a later frame.
    await flushFrames();
    await expect
      .element(
        page.getByRole("status", { name: "Select item renders after mount" }),
      )
      .toHaveTextContent("0");
    const item = page.getByRole("option", { name: "Apple" });
    await expect.element(item).toHaveAttribute("tabindex", "-1");
  },
);

test(
  "does not render the items of a list inside a select popover again",
  { meta },
  async () => {
    await page.getByRole("combobox", { name: "Vegetable" }).click();
    const item = page.getByRole("option", { name: "Carrot" });
    await expect.element(item).toBeVisible();
    // A second render would come in a later frame.
    await flushFrames();
    await expect
      .element(
        page.getByRole("status", { name: "Nested item renders after mount" }),
      )
      .toHaveTextContent("0");
  },
);

test("keeps the items in the tab order until they hydrate", async () => {
  const { hydrate, consoleError } = renderFromServer(createElement(FruitList));
  const item = page.getByRole("option", { name: "Banana" });
  await expect.element(item).toBeVisible();
  await expect.element(item).not.toHaveAttribute("tabindex");

  hydrate();
  await expect.element(item).toHaveAttribute("tabindex", "-1");
  await expect.element(item).toHaveAttribute("role", "option");
  expect(consoleError).not.toHaveBeenCalled();
});

// React doesn't fix an attribute from the server that differs in the first
// client render, so the items must match it even if the list hydrates first.
for (const [title, role, props] of [
  ["listbox", "listbox", {}],
  ["tree", "tree", { role: "tree" }],
  [
    "tree with the role in the render prop",
    "tree",
    { render: createElement("div", { role: "tree" }) },
  ],
] as const) {
  test(`hydrates the items after their ${title}`, async () => {
    const { hydrate, consoleError } = renderFromServer(
      createElement(LateFruitList, props),
    );
    const list = page.getByRole(role, { name: "Fruit list" });
    const item = list.getByRole(role === "tree" ? "treeitem" : "option", {
      name: "Banana",
    });
    await expect.element(item).toBeVisible();

    hydrate();
    await expect.element(item).toHaveAttribute("tabindex", "-1");
    expect(consoleError).not.toHaveBeenCalled();

    list.element().focus();
    await userEvent.tab();
    await expect
      .element(page.getByRole("button", { name: "Save" }))
      .toHaveFocus();
  });
}

// Only the element has this role, so the items get it after they hydrate.
test("updates the item role after hydration if the list has another one", async () => {
  const { hydrate, consoleError } = renderFromServer(
    createElement(LateFruitList, {
      render: (props) => createElement("div", { ...props, role: "tree" }),
    }),
  );
  const list = page.getByRole("tree", { name: "Fruit list" });
  await expect.element(list.getByText("Banana")).toBeVisible();

  hydrate();
  await expect
    .element(list.getByRole("treeitem", { name: "Banana" }))
    .toBeVisible();
  expect(consoleError).not.toHaveBeenCalled();
});

// The select has no list element to read the role from, so the select items
// must not replace the role of the combobox items with a default.
test("keeps the item role of a tree in a select with a search field", async () => {
  await page.getByRole("combobox", { name: "Category" }).click();
  const tree = page.getByRole("tree", { name: "Category tree" });
  await expect
    .element(tree.getByRole("treeitem", { name: "Fruits" }))
    .toBeVisible();
});

// The popover has the dialog role while there's a list inside it.
test("sets the item role when a select popover becomes the list again", async () => {
  await page.getByRole("combobox", { name: "City" }).click();
  await page.getByRole("button", { name: "Show all cities" }).click();
  const list = page.getByRole("listbox", { name: "Cities" });
  await expect
    .element(list.getByRole("option", { name: "Tokyo" }))
    .toBeVisible();
});

test("uses the list role from the render function for the items", async () => {
  const tree = page.getByRole("tree", { name: "Folders" });
  await expect
    .element(tree.getByRole("treeitem", { name: "Archive" }))
    .toBeVisible();
});

// The dialog looks for a tabbable element before the store has the items.
test("focuses the first item when a dialog opens with a toolbar", async () => {
  await page.getByRole("button", { name: "Write a note" }).click();
  const note = page.getByRole("dialog", { name: "Note" });
  await expect
    .element(note.getByRole("button", { name: "Bold" }))
    .toHaveFocus();
});

// The dialog finds the first option before the store has the items, although
// the search field, which is the composite element, comes after the list.
test("activates the first result when a dialog opens with a list", async () => {
  await page.getByRole("button", { name: "Find a fruit" }).click();
  const search = page.getByRole("combobox", { name: "Search fruits" });
  await expect.element(search).toHaveFocus();
  const option = page
    .getByRole("listbox", { name: "Results" })
    .getByRole("option", { name: "Apple" });
  await expect.element(option).toHaveAttribute("data-active-item");
});

// The panel looks for a tabbable element before the store has the items.
test("does not add a tab stop to a panel with a toolbar", async () => {
  await page.getByRole("tab", { name: "Text" }).click();
  await userEvent.tab();
  const panel = page.getByRole("tabpanel", { name: "Text" });
  await expect
    .element(panel.getByRole("button", { name: "Bold" }))
    .toHaveFocus();
});

test("does not keep the row size when a grid stops being a composite element", async () => {
  // The grid reads the screen size while it mounts.
  await page.viewport(400, 720);
  await page.getByRole("button", { name: "Choose a seat" }).click();
  const seat = page.getByRole("gridcell", { name: "1A" });
  await expect.element(seat).toHaveFocus();
  await expect.element(seat).not.toHaveAttribute("aria-setsize");
});

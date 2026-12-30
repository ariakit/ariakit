import { init } from "@ariakit/store";
import { expect, test, vi } from "vitest";
import { createComboboxStore } from "../combobox/combobox-store.ts";
import { createDialogStore } from "../dialog/dialog-store.ts";
import { createMenubarStore } from "../menubar/menubar-store.ts";
import { createPopoverStore } from "../popover/popover-store.ts";
import { createMenuStore } from "./menu-store.ts";

// https://github.com/ariakit/ariakit/issues/7410
test("places menus beside the items of a vertical menubar", () => {
  const menubar = createMenubarStore({ orientation: "vertical" });
  const menu = createMenuStore({ menubar });
  expect(menu.getState().placement).toBe("right-start");
  const stop = init(menu);
  expect(menu.getState().placement).toBe("right-start");
  stop();
});

test("places menus below the items of a horizontal menubar", () => {
  const menubar = createMenubarStore({ orientation: "horizontal" });
  const menu = createMenuStore({ menubar });
  expect(menu.getState().placement).toBe("bottom-start");
});

test("places submenus beside the items of a vertical parent menu", () => {
  const parent = createMenuStore();
  const submenu = createMenuStore({ parent });
  expect(submenu.getState().placement).toBe("right-start");
});

test("places submenus below the items of a horizontal parent menu", () => {
  const parent = createMenuStore({ orientation: "horizontal" });
  const submenu = createMenuStore({ parent });
  expect(submenu.getState().placement).toBe("bottom-start");
});

test("follows the parent menu instead of the menubar", () => {
  const menubar = createMenubarStore({ orientation: "vertical" });
  const parent = createMenuStore({ menubar, orientation: "horizontal" });
  const submenu = createMenuStore({ parent, menubar });
  expect(submenu.getState().placement).toBe("bottom-start");
});

test("keeps an explicit placement in a vertical menubar", () => {
  const menubar = createMenubarStore({ orientation: "vertical" });
  const menu = createMenuStore({ menubar, placement: "left-start" });
  const stop = init(menu);
  expect(menu.getState().placement).toBe("left-start");
  stop();
});

test("keeps an explicit placement in a vertical parent menu", () => {
  const parent = createMenuStore();
  const submenu = createMenuStore({ parent, placement: "left-start" });
  const stop = init(submenu);
  expect(submenu.getState().placement).toBe("left-start");
  stop();
});

// A store passed with the `store` or `popover` option carries the placement it
// already holds, which the derived default must not replace, the same way it
// gives way to an explicit placement. A popover store is merged below the menu,
// inside the hovercard store, so it applies its placement while the menu store
// initializes rather than when the menu store resolves its own.
test("keeps the placement of a popover store passed to a submenu", () => {
  const parent = createMenuStore();
  const submenu = createMenuStore({ parent, popover: createPopoverStore() });
  expect(submenu.getState().placement).toBe("right-start");
  const stop = init(submenu);
  expect(submenu.getState().placement).toBe("bottom");
  stop();
});

// The first assertion pins the order of the defaultValue call: a store merged
// into the menu is resolved before the derived default, so the placement
// changes across initialization only when an explicit placement outranked the
// store there, and no first render has to be corrected here.
test("keeps the placement of a store passed to a submenu", () => {
  const parent = createMenuStore();
  const submenu = createMenuStore({ parent, store: createMenuStore() });
  expect(submenu.getState().placement).toBe("bottom-start");
  const stop = init(submenu);
  expect(submenu.getState().placement).toBe("bottom-start");
  stop();
});

test("keeps the derived placement of a store created in the same menu", () => {
  const parent = createMenuStore();
  const submenu = createMenuStore({
    parent,
    store: createMenuStore({ parent }),
  });
  const stop = init(submenu);
  expect(submenu.getState().placement).toBe("right-start");
  stop();
});

// The combobox store shares the popover state of the menu that renders it, but
// the menu is the element that gets placed, so it keeps its own placement and
// the current placement that follows from it.
test("keeps the derived placement of a submenu with a combobox", () => {
  const parent = createMenuStore();
  const submenu = createMenuStore({ parent, combobox: createComboboxStore() });
  const stop = init(submenu);
  expect(submenu.getState().placement).toBe("right-start");
  expect(submenu.getState().currentPlacement).toBe("right-start");
  stop();
});

test("keeps an explicit placement of a menu with a combobox", () => {
  const combobox = createComboboxStore({ placement: "top" });
  const menu = createMenuStore({ combobox, placement: "left-start" });
  const stop = init(menu);
  expect(menu.getState().placement).toBe("left-start");
  stop();
});

// https://github.com/ariakit/ariakit/issues/7621
test("a hide request on the combobox store runs the handler of the menu", () => {
  const combobox = createComboboxStore({ defaultOpen: true });
  const menu = createMenuStore({ combobox });
  // Like the store of the Dialog that renders the menu.
  const dialog = createDialogStore({ store: menu });
  const stop = init(dialog);
  let canHide = false;
  const handler = vi.fn((hide: () => void) => {
    if (!canHide) return;
    hide();
  });
  const unregister = dialog.unstable_onHideRequest(handler);

  combobox.hide();
  menu.hide();
  expect(handler).toHaveBeenCalledTimes(2);
  expect(combobox.getState().open).toBe(true);
  expect(menu.getState().open).toBe(true);

  canHide = true;
  combobox.hide();
  expect(handler).toHaveBeenCalledTimes(3);
  expect(combobox.getState().open).toBe(false);
  expect(menu.getState().open).toBe(false);
  expect(dialog.getState().open).toBe(false);

  unregister();
  stop();
});

// https://github.com/ariakit/ariakit/issues/7621
test("a hide request on the combobox store runs the handler of a menu that receives another store", () => {
  const combobox = createComboboxStore({ defaultOpen: true });
  // Like a MenuProvider that receives a menu store through the store prop and
  // the combobox store from the ComboboxProvider context.
  const outer = createMenuStore({ defaultOpen: true });
  const menu = createMenuStore({ store: outer, combobox });
  const dialog = createDialogStore({ store: menu });
  const stop = init(dialog);
  let canHide = false;
  const handler = vi.fn((hide: () => void) => {
    if (!canHide) return;
    hide();
  });
  const unregister = dialog.unstable_onHideRequest(handler);

  combobox.hide();
  expect(handler).toHaveBeenCalledTimes(1);
  expect(combobox.getState().open).toBe(true);
  expect(menu.getState().open).toBe(true);

  canHide = true;
  combobox.hide();
  expect(handler).toHaveBeenCalledTimes(2);
  expect(combobox.getState().open).toBe(false);
  expect(menu.getState().open).toBe(false);

  unregister();
  stop();
});

// https://github.com/ariakit/ariakit/issues/7621
test("a hide request on the combobox store runs the handler once when menus that share handlers link it", () => {
  const combobox = createComboboxStore({ defaultOpen: true });
  // Like a menu store created inside a ComboboxProvider and passed to a
  // MenuProvider in the same ComboboxProvider.
  const outer = createMenuStore({ combobox });
  const menu = createMenuStore({ store: outer, combobox });
  const dialog = createDialogStore({ store: menu });
  const stop = init(dialog);
  const handler = vi.fn((hide: () => void) => hide());
  const unregister = dialog.unstable_onHideRequest(handler);

  combobox.hide();
  expect(handler).toHaveBeenCalledTimes(1);
  expect(combobox.getState().open).toBe(false);
  expect(menu.getState().open).toBe(false);

  unregister();
  stop();
});

// https://github.com/ariakit/ariakit/issues/7621
test("a hide request on the combobox store still runs the handler after one of two menus that share handlers is destroyed", () => {
  const combobox = createComboboxStore({ defaultOpen: true });
  const outer = createMenuStore({ combobox });
  const inner = createMenuStore({ store: outer, combobox });
  const dialog = createDialogStore({ store: outer });
  const stopDialog = init(dialog);
  const stopInner = init(inner);
  const handler = vi.fn();
  const unregister = dialog.unstable_onHideRequest(handler);

  stopInner();
  combobox.hide();
  expect(handler).toHaveBeenCalledTimes(1);
  expect(combobox.getState().open).toBe(true);
  expect(outer.getState().open).toBe(true);

  unregister();
  stopDialog();
});

// https://github.com/ariakit/ariakit/issues/8906
test.each([
  ["child", "parent"],
  ["parent", "child"],
] as const)(
  "preserves an explicit anchor set on a linked %s store",
  (owner, other) => {
    const parent = createMenuStore();
    const child = createMenuStore({ store: parent });
    const stores = { parent, child };
    const stop = init(child);
    const button = document.createElement("button");
    const nextButton = document.createElement("button");

    stores[other].setDisclosureElement(button);
    stores[owner].setAnchorElement(button);
    stores[other].setDisclosureElement(nextButton);
    expect(parent.getState().anchorElement).toBe(button);
    expect(child.getState().anchorElement).toBe(button);
    stop();
  },
);

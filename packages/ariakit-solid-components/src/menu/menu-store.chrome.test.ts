import { createRoot, createSignal, flush } from "solid-js";
import { expect, onTestFinished, test, vi } from "vitest";
import { createComboboxStore } from "../combobox/combobox-store.ts";
import { createMenubarStore } from "../menubar/menubar-store.ts";
import { createMenuStore, useMenuStore } from "./menu-store.ts";

test("controlled menu values revert declined changes without echoing prop updates", () => {
  const [values, setValues] = createSignal({ view: "list" });
  const change = vi.fn();
  const store = createRoot((dispose) => {
    onTestFinished(dispose);

    return createMenuStore({
      get values() {
        return values();
      },
      setValues: change,
    });
  });

  flush();
  store.setValue("view", "grid");
  flush();
  expect(store.getState().values.view).toBe("list");
  expect(change.mock.calls).toEqual([[{ view: "grid" }]]);
  setValues({ view: "icons" });
  flush();
  expect(store.getState().values.view).toBe("icons");
  expect(change).toHaveBeenCalledTimes(1);
});

test("menus share values and close ancestors without sharing placement", () => {
  const { parent, child } = createRoot((dispose) => {
    onTestFinished(dispose);
    const menubar = createMenubarStore();
    const parent = useMenuStore({ menubar, defaultOpen: true });
    const child = createMenuStore({ parent, menubar, defaultOpen: true });
    return { parent, child };
  });

  flush();
  expect(parent.getState()).toMatchObject({
    timeout: 0,
    placement: "bottom-start",
  });
  expect(child.getState()).toMatchObject({
    timeout: 150,
    placement: "right-start",
  });
  child.setValue("view", "grid");
  expect(parent.getState().values).toEqual({ view: "grid" });
  child.hideAll();
  expect(child.getState().open).toBe(false);
  expect(parent.getState().open).toBe(false);
});

test("a linked combobox shares navigation and hide requests with its menu", () => {
  const { combobox, menu } = createRoot((dispose) => {
    onTestFinished(dispose);
    const combobox = createComboboxStore({ id: "search", placement: "top" });
    const menu = createMenuStore({ combobox });
    return { combobox, menu };
  });

  flush();
  expect(menu.getState()).toMatchObject({
    id: "search",
    placement: "bottom-start",
  });
  menu.show();
  combobox.move("a");
  expect(menu.getState().activeId).toBe("a");

  const prevent = vi.fn();
  const remove = menu.unstable_onHideRequest(prevent);
  combobox.hide();
  expect(prevent).toHaveBeenCalledTimes(1);
  expect(menu.getState().open).toBe(true);
  remove();
  combobox.hide();
  expect(menu.getState().open).toBe(false);
});

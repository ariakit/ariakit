import { render } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { expect, onTestFinished, test, vi } from "vitest";
import { useComboboxContext } from "../combobox/combobox-context.tsx";
import { ComboboxProvider } from "../combobox/combobox-provider.tsx";
import type { ComboboxStore } from "../combobox/combobox-store.ts";
import { SelectAnchor } from "./select-anchor.tsx";
import { useSelectContext } from "./select-context.tsx";
import { SelectDismiss } from "./select-dismiss.tsx";
import { SelectGroupLabel } from "./select-group-label.tsx";
import { SelectGroup } from "./select-group.tsx";
import { SelectHeading } from "./select-heading.tsx";
import { SelectItemCheck } from "./select-item-check.tsx";
import { SelectItemSelected } from "./select-item-selected.tsx";
import { SelectItem } from "./select-item.tsx";
import { SelectLabel } from "./select-label.tsx";
import { SelectList } from "./select-list.tsx";
import { SelectPopover } from "./select-popover.tsx";
import { SelectProvider } from "./select-provider.tsx";
import { SelectRenderer } from "./select-renderer.tsx";
import { SelectRow } from "./select-row.tsx";
import { SelectSeparator } from "./select-separator.tsx";
import { createSelectStore, useSelectStore } from "./select-store.ts";
import type { SelectStore } from "./select-store.ts";
import { SelectValue } from "./select-value.tsx";
import { Select } from "./select.tsx";

function mount(content: () => JSX.Element) {
  const root = document.body.appendChild(document.createElement("div"));
  const dispose = render(content, root);
  onTestFinished(() => {
    dispose();
    root.remove();
  });
  flush();
  return root;
}

async function settle() {
  flush();
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  flush();
}

function key(node: HTMLElement, key: string) {
  const event = new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
  });
  node.dispatchEvent(event);
  flush();
  return event;
}

test("the first enabled item supplies the value and a click selects and dismisses", async () => {
  let store!: SelectStore;
  const [id, setId] = createSignal("fruit");
  function Trigger() {
    store = useSelectContext()!;
    return (
      <SelectAnchor>
        <Select />
      </SelectAnchor>
    );
  }
  const root = mount(() => (
    <SelectProvider animated={false}>
      <SelectLabel id={id()}>Fruit</SelectLabel>
      <Trigger />
      <SelectPopover>
        <SelectHeading id="heading">Choose</SelectHeading>
        <SelectGroup>
          <SelectGroupLabel id="group">Fruit</SelectGroupLabel>
          <SelectItem disabled value="Apple" />
          <SelectItem value="Pear" />
          <SelectSeparator />
          <SelectItem value="Plum" />
        </SelectGroup>
        <SelectDismiss />
      </SelectPopover>
    </SelectProvider>
  ));
  await settle();
  const trigger = root.querySelector<HTMLButtonElement>("[role=combobox]")!;
  const list = root.querySelector<HTMLElement>("[role=listbox]")!;
  const items = root.querySelectorAll<HTMLElement>("[role=option]");
  expect(trigger.textContent).toBe("Pear");
  expect(trigger.type).toBe("button");
  expect(trigger.querySelector("svg")).toBeTruthy();
  expect(trigger.getAttribute("aria-controls")).toBe(list.id);
  expect(trigger.getAttribute("aria-labelledby")).toBe("fruit");
  expect(list.getAttribute("aria-labelledby")).toBe("heading");
  expect(
    list.querySelector("[role=group]")?.getAttribute("aria-labelledby"),
  ).toBe("group");
  expect(store.getState().anchorElement).toBe(trigger.parentElement);
  expect(store.getState().listElement).toBe(list);
  expect(items[1]?.getAttribute("aria-selected")).toBe("true");
  setId("renamed");
  flush();
  store.getState().labelElement!.click();
  await settle();
  expect(trigger.getAttribute("aria-labelledby")).toBe("renamed");
  expect(document.activeElement).toBe(trigger);
  trigger.click();
  await settle();
  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  expect(document.activeElement).toBe(list);
  items[2]!.click();
  await settle();
  expect(trigger.textContent).toBe("Plum");
  expect(document.activeElement).toBe(trigger);
  expect(list.hidden).toBe(true);
  trigger.click();
  await settle();
  list.querySelector("button")!.click();
  await settle();
  expect(store.getState().open).toBe(false);
});

test("closed navigation skips actions, loops and shares typeahead with the list", async () => {
  const root = mount(() => (
    <SelectProvider defaultValue="Pear" focusLoop>
      <Select showOnKeyDown={false} />
      <SelectList>
        <SelectItem>Action</SelectItem>
        <SelectItem value="Apple" />
        <SelectItem value="Pear" />
        <SelectItem value="Plum" disabled />
        <SelectItem>Another action</SelectItem>
      </SelectList>
    </SelectProvider>
  ));
  await settle();
  const trigger = root.querySelector("button")!;
  trigger.focus();
  expect(key(trigger, "ArrowDown").defaultPrevented).toBe(true);
  await settle();
  expect(trigger.textContent).toBe("Apple");
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  key(trigger, "p");
  await settle();
  expect(trigger.textContent).toBe("Pear");
});

test("the native select tracks multiple values, reset, autofill and name changes", async () => {
  const [name, setName] = createSignal<string>();
  const root = mount(() => (
    <form>
      <SelectProvider defaultValue={["Pear", "Peach"]}>
        <Select name={name()}>
          <SelectValue fallback={["None"]}>
            {(value) => value.join(", ")}
          </SelectValue>
        </Select>
        <SelectList alwaysVisible>
          <SelectItem value="Pear">
            <SelectItemCheck>yes</SelectItemCheck>
            <SelectItemSelected>
              {(selected) => (selected ? "on" : "off")}
            </SelectItemSelected>
          </SelectItem>
          <SelectItem value="Plum" />
          <SelectItem value="Plum" />
        </SelectList>
      </SelectProvider>
    </form>
  ));
  await settle();
  const form = root.querySelector("form")!;
  const trigger = root.querySelector("button")!;
  const item = root.querySelector<HTMLElement>("[role=option]")!;
  expect(trigger.textContent).toBe("Pear, Peach");
  expect(item.textContent).toBe("yeson");
  setName("fruit");
  flush();
  const native = root.querySelector("select")!;
  expect(native.multiple).toBe(true);
  expect(native.options).toHaveLength(3);
  expect(new FormData(form).getAll("fruit")).toEqual(["Peach", "Pear"]);
  native.value = "Plum";
  native.dispatchEvent(new Event("change", { bubbles: true }));
  flush();
  expect(trigger.textContent).toBe("Plum");
  expect(trigger.hasAttribute("data-autofill")).toBe(true);
  expect(item.textContent).toBe("off");
  trigger.click();
  flush();
  item.click();
  flush();
  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  expect(trigger.hasAttribute("data-autofill")).toBe(false);
  form.reset();
  expect(new FormData(form).getAll("fruit")).toEqual(["Pear", "Plum"]);
  setName(undefined);
  flush();
  expect(root.querySelector("select")).toBeNull();
  expect(root.querySelector("button")).toBe(trigger);
});

test("controlled values reconcile declined requests and follow new props", () => {
  const [value, setValue] = createSignal("A");
  const change = vi.fn();
  let store!: SelectStore;
  const root = mount(() => {
    store = useSelectStore({
      get value() {
        return value();
      },
      setValue: change,
    });
    return <Select store={store} name="choice" />;
  });
  expect(useSelectStore).toBe(createSelectStore);
  store.setValue("B");
  flush();
  expect(change).toHaveBeenCalledWith("B");
  expect(store.getState().value).toBe("A");
  setValue("C");
  flush();
  expect(root.querySelector("button")?.textContent).toBe("C");
  expect(change).toHaveBeenCalledTimes(1);
});

test("a nested grid owns the composite, and Escape restores the original value", async () => {
  let store!: SelectStore;
  const root = mount(() => {
    store = createSelectStore({ defaultValue: "Pear", animated: false });
    return (
      <>
        <Select store={store} />
        <SelectPopover store={store}>
          <SelectList role="grid">
            <SelectRow>
              <SelectItem value="Pear" />
              <SelectItem value="Plum" hideOnClick={false} />
            </SelectRow>
          </SelectList>
        </SelectPopover>
      </>
    );
  });
  await settle();
  const grid = root.querySelector<HTMLElement>("[role=grid]")!;
  expect(store.getState().listElement).toBe(grid);
  expect(store.getState().compositeElement).toBe(grid);
  expect(grid.querySelector("[role=row]")).toBeTruthy();
  expect(root.querySelector("[role=listbox]")).toBeNull();
  store.show();
  await settle();
  store.setValue("Plum");
  flush();
  key(grid, "Escape");
  await settle();
  expect(store.getState().value).toBe("Pear");
  expect(store.getState().open).toBe(false);
});

test("the renderer persists selected nested rows only while mounted", () => {
  let store!: SelectStore;
  const root = mount(() => {
    store = createSelectStore({ defaultValue: "Plum", animated: false });
    return (
      <SelectRenderer
        store={store}
        scrollElement={null}
        itemSize={24}
        items={[
          { id: "first" },
          { id: "group", items: [{ value: "Plum" }] },
          { id: "other", value: "Pear" },
          { id: "last" },
        ]}
      >
        {(item) => <div data-id={item.id} ref={item.ref} style={item.style} />}
      </SelectRenderer>
    );
  });
  const ids = () =>
    Array.from(
      root.querySelectorAll<HTMLElement>("[data-id]"),
      (row) => row.dataset.id,
    );
  expect(ids()).toEqual([]);
  store.show();
  flush();
  expect(ids()).toEqual(["first", "group", "last"]);
  store.setValue("Pear");
  flush();
  expect(ids()).toEqual(["first", "other", "last"]);
});

test("keyboard opening restores the active value before moving and committing", async () => {
  const root = mount(() => (
    <SelectProvider
      defaultValue="A"
      animated={false}
      defaultItems={[
        { id: "a", value: "A" },
        { id: "b", value: "B" },
      ]}
    >
      <Select />
      <SelectPopover unmountOnHide>
        <SelectItem id="a" value="A" />
        <SelectItem id="b" value="B" />
      </SelectPopover>
    </SelectProvider>
  ));
  const trigger = root.querySelector("button")!;
  trigger.focus();
  expect(root.querySelector("[role=listbox]")).toBeNull();
  key(trigger, "ArrowDown");
  await settle();
  await settle();
  const list = root.querySelector<HTMLElement>("[role=listbox]")!;
  expect(document.activeElement).toBe(list);
  expect(list.getAttribute("aria-activedescendant")).toBe("a");
  key(list, "ArrowDown");
  await settle();
  expect(list.getAttribute("aria-activedescendant")).toBe("b");
  key(list, "Enter");
  await settle();
  expect(trigger.textContent).toBe("B");
  expect(list.isConnected).toBe(false);
  expect(document.activeElement).toBe(trigger);
});

test("hover callbacks cannot activate closed items or move focus after hiding", async () => {
  let store!: SelectStore;
  const hover = vi.fn(() => {
    store.hide();
    return true;
  });
  const root = mount(() => {
    store = createSelectStore({ defaultValue: "A", animated: false });
    return (
      <SelectList store={store} alwaysVisible>
        <SelectItem id="a" value="A" />
        <SelectItem id="b" value="B" focusOnHover={hover} />
      </SelectList>
    );
  });
  await settle();
  const target = root.querySelector<HTMLElement>("#b")!;
  const move = () =>
    target.dispatchEvent(
      new MouseEvent("mousemove", { bubbles: true, movementX: 1 }),
    );
  move();
  expect(hover).not.toHaveBeenCalled();
  store.show();
  flush();
  move();
  flush();
  expect(hover).toHaveBeenCalledOnce();
  expect(store.getState().activeId).toBe("a");
  expect(store.getState().open).toBe(false);
});

test("a parent combobox shares visibility and labels but keeps its own input value", async () => {
  let select!: SelectStore;
  let search!: ComboboxStore;
  function Search() {
    select = useSelectContext()!;
    search = useComboboxContext()!;
    return (
      <>
        <SelectLabel>Fruit</SelectLabel>
        <Select />
        <SelectPopover autoFocusOnShow={false}>
          <input />
        </SelectPopover>
      </>
    );
  }
  const root = mount(() => (
    <ComboboxProvider defaultInputValue="query" animated={false}>
      <SelectProvider defaultValue="Pear">
        <Search />
      </SelectProvider>
    </ComboboxProvider>
  ));
  expect(select.combobox).toBe(search);
  expect(select.getState().id).toBe(search.getState().id);
  expect(search.getState().selectLabelElement).toBe(
    select.getState().labelElement,
  );
  expect(root.querySelector("[role=dialog]")).toBeTruthy();
  expect(select.getState().listElement).toBeNull();
  root.querySelector("button")!.click();
  await settle();
  expect(search.getState().open).toBe(true);
  search.hide();
  await settle();
  expect(select.getState().open).toBe(false);
  expect(select.getState().value).toBe("Pear");
  expect(search.getState().inputValue).toBe("query");
});

test("an initially open select adopts its trigger instead of the previous focus", async () => {
  const [visible, setVisible] = createSignal(false);
  const [open, setOpen] = createSignal(true);
  const root = mount(() => (
    <>
      <button type="button">Previous</button>
      {visible() && (
        <SelectProvider open={open()} setOpen={setOpen} defaultValue="Pear">
          <Select />
          <SelectPopover unmountOnHide>
            <SelectItem value="Pear" />
          </SelectPopover>
        </SelectProvider>
      )}
    </>
  ));
  root.querySelector("button")!.focus();
  setVisible(true);
  await settle();
  const trigger = root.querySelector<HTMLButtonElement>("[role=combobox]")!;
  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  trigger.focus();
  trigger.click();
  await settle();
  expect(open()).toBe(false);
  await expect.poll(() => root.querySelector("[role=listbox]")).toBeNull();
  trigger.click();
  await settle();
  expect(trigger.getAttribute("aria-expanded")).toBe("true");
});

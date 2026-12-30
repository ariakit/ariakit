import { render } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { createRoot, createSignal, flush } from "solid-js";
import { expect, onTestFinished, test, vi } from "vitest";
import { Role } from "../role/role.tsx";
import { ComboboxAnchor } from "./combobox-anchor.tsx";
import { ComboboxCancel } from "./combobox-cancel.tsx";
import { ComboboxDisclosure } from "./combobox-disclosure.tsx";
import { ComboboxDismiss } from "./combobox-dismiss.tsx";
import { ComboboxGroupLabel } from "./combobox-group-label.tsx";
import { ComboboxGroup } from "./combobox-group.tsx";
import { ComboboxHeading } from "./combobox-heading.tsx";
import { ComboboxInputValue } from "./combobox-input-value.tsx";
import { ComboboxItemCheck } from "./combobox-item-check.tsx";
import { ComboboxItemSelected } from "./combobox-item-selected.tsx";
import { ComboboxItemValue } from "./combobox-item-value.tsx";
import { ComboboxItem } from "./combobox-item.tsx";
import { ComboboxLabel } from "./combobox-label.tsx";
import { ComboboxList } from "./combobox-list.tsx";
import { ComboboxPopover, useComboboxPopover } from "./combobox-popover.tsx";
import { ComboboxProvider } from "./combobox-provider.tsx";
import { ComboboxRow } from "./combobox-row.tsx";
import { ComboboxSelectLabel } from "./combobox-select-label.tsx";
import { ComboboxSelect } from "./combobox-select.tsx";
import { ComboboxSelectedValue } from "./combobox-selected-value.tsx";
import { createComboboxStore, useComboboxStore } from "./combobox-store.ts";
import type { ComboboxStore } from "./combobox-store.ts";
import { Combobox } from "./combobox.tsx";

function mount(content: () => JSX.Element) {
  const root = document.createElement("form");
  document.body.appendChild(root);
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
function type(node: HTMLInputElement, value: string, isComposing = false) {
  node.focus();
  node.value = value;
  node.dispatchEvent(
    new InputEvent("input", {
      bubbles: true,
      inputType: "insertText",
      isComposing,
    }),
  );
  flush();
}
function key(node: HTMLElement, key: string) {
  node.dispatchEvent(
    new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
  );
  flush();
}

test("controlled input and selection requests can be declined without echoing props", () => {
  const [value, setValue] = createSignal("one");
  const requested = vi.fn();
  const selection = vi.fn();
  const store = createRoot((dispose) => {
    onTestFinished(dispose);
    return useComboboxStore({
      get value() {
        return value();
      },
      setValue: requested,
      selectedValue: "a",
      setSelectedValue: selection,
    });
  });
  flush();
  store.setInputValue("two");
  store.setSelectedValue("b");
  flush();
  expect(store.getState()).toMatchObject({
    value: "one",
    inputValue: "one",
    selectedValue: "a",
  });
  setValue("three");
  flush();
  expect(store.getState().inputValue).toBe("three");
  expect(requested.mock.calls).toEqual([["two"]]);
  expect(selection.mock.calls).toEqual([["b"]]);
});

test("labels, disclosure, cancel and dismiss share the popup without replacing the input", async () => {
  const root = mount(() => (
    <ComboboxProvider animated={false}>
      <ComboboxLabel>Fruit</ComboboxLabel>
      <ComboboxAnchor>
        <Combobox />
        <ComboboxDisclosure />
        <ComboboxCancel hideWhenEmpty />
      </ComboboxAnchor>
      <output>
        <ComboboxInputValue />
      </output>
      <ComboboxPopover unmountOnHide>
        <ComboboxHeading>Choose fruit</ComboboxHeading>
        <ComboboxItem value="Apple" />
        <ComboboxDismiss>Dismiss</ComboboxDismiss>
      </ComboboxPopover>
    </ComboboxProvider>
  ));
  const input = root.querySelector("input")!;
  expect(root.querySelector("label")?.htmlFor).toBe(input.id);
  expect(root.querySelector("[aria-label='Clear input']")).toBeNull();
  root.querySelector("button")!.click();
  await settle();
  const list = root.querySelector("[role=listbox]")!;
  expect(input.getAttribute("aria-controls")).toBe(list.id);
  expect(input.getAttribute("aria-expanded")).toBe("true");
  expect(list.getAttribute("aria-labelledby")).toBe(
    root.querySelector("h1")?.id,
  );
  type(input, "ap");
  expect(root.querySelector("output")?.textContent).toBe("ap");
  const cancel = root.querySelector<HTMLButtonElement>(
    "[aria-label='Clear input']",
  )!;
  expect(cancel.getAttribute("aria-controls")).toBe(input.id);
  cancel.click();
  await settle();
  expect(input.value).toBe("");
  expect(cancel.isConnected).toBe(false);
  list.querySelector("button")!.click();
  await settle();
  expect(list.isConnected).toBe(false);
  expect(root.querySelector("input")).toBe(input);
});

test("inline autocomplete keeps typed case and keyboard navigation selects a different option", async () => {
  let store!: ComboboxStore;
  const root = mount(() => {
    store = createComboboxStore();
    return (
      <>
        <Combobox
          store={store}
          autoSelect
          autoComplete="both"
          showMinLength={2}
        />
        <ComboboxList store={store}>
          <ComboboxItem value="Apricot" disabled />
          <ComboboxItem id="apple" value="Apple" />
          <ComboboxItem id="pear" value="Pear" />
        </ComboboxList>
      </>
    );
  });
  const input = root.querySelector("input")!;
  type(input, "a");
  expect(store.getState().open).toBe(false);
  type(input, "ap");
  await settle();
  expect(input.getAttribute("aria-activedescendant")).toBe("apple");
  expect(input.value).toBe("apple");
  expect([input.selectionStart, input.selectionEnd]).toEqual([2, 5]);
  key(input, "ArrowDown");
  await settle();
  expect(input.value).toBe("Pear");
  key(input, "Enter");
  await settle();
  expect(store.getState()).toMatchObject({
    selectedValue: "Pear",
    inputValue: "Pear",
    open: false,
  });
});

test("composition defers auto selection until the IME finishes", async () => {
  const root = mount(() => (
    <ComboboxProvider>
      <Combobox autoSelect autoComplete="both" />
      <ComboboxList>
        <ComboboxItem id="tokyo" value="東京" />
      </ComboboxList>
    </ComboboxProvider>
  ));
  const input = root.querySelector("input")!;
  input.dispatchEvent(
    new CompositionEvent("compositionstart", { bubbles: true }),
  );
  type(input, "東", true);
  await settle();
  expect(input.hasAttribute("aria-activedescendant")).toBe(false);
  input.dispatchEvent(
    new CompositionEvent("compositionend", { bubbles: true }),
  );
  await settle();
  await settle();
  expect(input.getAttribute("aria-activedescendant")).toBe("tokyo");
  expect(input.value).toBe("東京");
});

test("multiselect toggles checks and submits each selection without the input draft", async () => {
  const root = mount(() => (
    <ComboboxProvider defaultSelectedValue={["Tea"]} defaultOpen>
      <Combobox name="drink" />
      <ComboboxList>
        <ComboboxItem value="Tea">
          <ComboboxItemCheck />
          <ComboboxItemSelected>
            {(selected) => (selected ? "yes" : "no")}
          </ComboboxItemSelected>
        </ComboboxItem>
        <ComboboxItem value="Water" />
      </ComboboxList>
      <output>
        <ComboboxSelectedValue fallback="None" />
      </output>
    </ComboboxProvider>
  ));
  await settle();
  const [tea, water] = root.querySelectorAll<HTMLElement>("[role=option]");
  expect(tea?.querySelector("svg")).toBeTruthy();
  expect(tea?.textContent).toBe("yes");
  expect(
    root.querySelector("[role=listbox]")?.getAttribute("aria-multiselectable"),
  ).toBe("true");
  water!.click();
  flush();
  expect(new FormData(root).getAll("drink")).toEqual(["Tea", "Water"]);
  tea!.click();
  flush();
  expect(tea?.textContent).toBe("no");
  expect(tea?.querySelector("svg")).toBeNull();
  expect(new FormData(root).getAll("drink")).toEqual(["Water"]);
  water!.click();
  flush();
  expect(root.querySelector("output")?.textContent).toBe("None");
});

test("nested grids own row semantics and highlight normalized, overlapping matches", async () => {
  const root = mount(() => (
    <ComboboxProvider defaultOpen>
      <Combobox />
      <ComboboxList>
        <ComboboxList role="grid">
          <ComboboxGroup>
            <ComboboxGroupLabel>Group</ComboboxGroupLabel>
            <ComboboxRow>
              <ComboboxItem value="Café noir">
                <ComboboxItemValue userValue={["afe", "caf"]} />
              </ComboboxItem>
            </ComboboxRow>
          </ComboboxGroup>
        </ComboboxList>
      </ComboboxList>
    </ComboboxProvider>
  ));
  await settle();
  expect(root.querySelector("[role=listbox]")).toBeNull();
  const group = root.querySelector("[role=rowgroup]")!;
  expect(group.getAttribute("aria-labelledby")).toBe(
    group.firstElementChild?.id,
  );
  expect(group.querySelector("[role=row] [data-user-value]")?.textContent).toBe(
    "Café",
  );
  expect(group.querySelector("[data-autocomplete-value]")?.textContent).toBe(
    " noir",
  );
});

test("select typeahead, autofill and reset keep the native control in sync", async () => {
  const store = createRoot((dispose) => {
    onTestFinished(dispose);
    return createComboboxStore({ defaultSelectedValue: "Apple" });
  });
  const root = mount(() => (
    <ComboboxProvider store={store}>
      <ComboboxSelectLabel>Fruit</ComboboxSelectLabel>
      <ComboboxSelect name="fruit" />
      <ComboboxList>
        <ComboboxItem value="Apple" />
        <ComboboxItem value="Pear" />
      </ComboboxList>
    </ComboboxProvider>
  ));
  await settle();
  const button = root.querySelector("button")!;
  const native = root.querySelector("select")!;
  expect(button.getAttribute("aria-labelledby")).toBe(
    root.firstElementChild?.id,
  );
  expect(button.textContent).toBe("Apple");
  button.focus();
  key(button, "p");
  await settle();
  expect(button.textContent).toBe("Pear");
  expect(button.getAttribute("aria-expanded")).toBe("false");
  expect(new FormData(root).get("fruit")).toBe("Pear");
  native.value = "Apple";
  native.dispatchEvent(new Event("change", { bubbles: true }));
  flush();
  expect(button.getAttribute("data-autofill")).toBe("true");
  expect(button.textContent).toBe("Apple");
  root.reset();
  expect(native.value).toBe("Apple");
  store.setSelectedValue("Pear");
  await settle();
  expect(button.textContent).toBe("Pear");
  expect(button.hasAttribute("data-autofill")).toBe(false);
  root.reset();
  expect(native.value).toBe("Pear");
});

test("declining native autofill restores the controlled form value", async () => {
  const change = vi.fn();
  const root = mount(() => (
    <ComboboxProvider selectedValue="Pear" setSelectedValue={change}>
      <ComboboxSelect name="fruit" />
      <ComboboxList>
        <ComboboxItem value="Apple" />
        <ComboboxItem value="Pear" />
      </ComboboxList>
    </ComboboxProvider>
  ));
  await settle();
  const native = root.querySelector("select")!;
  native.value = "Apple";
  native.dispatchEvent(new Event("change", { bubbles: true }));
  await settle();
  expect(change.mock.calls).toEqual([["Apple"]]);
  expect(root.querySelector("[data-autofill]")).toBeNull();
  expect(new FormData(root).get("fruit")).toBe("Pear");
  root.reset();
  expect(native.value).toBe("Pear");
});

test("only an open select forwards key presses and respects option cancellation", async () => {
  const forwarded = vi.fn((event: KeyboardEvent) => event.preventDefault());
  const root = mount(() => (
    <ComboboxProvider defaultSelectedValue="Pear">
      <ComboboxSelect />
      <ComboboxList>
        <ComboboxItem value="Pear" onKeyDown={forwarded} />
      </ComboboxList>
    </ComboboxProvider>
  ));
  await settle();
  const button = root.querySelector("button")!;
  button.focus();
  const tab = () =>
    button.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Tab",
        code: "Tab",
        shiftKey: true,
        bubbles: true,
        cancelable: true,
      }),
    );
  expect(tab()).toBe(true);
  expect(forwarded).not.toHaveBeenCalled();
  button.click();
  await settle();
  expect(tab()).toBe(false);
  expect(forwarded).toHaveBeenCalledOnce();
  expect(forwarded.mock.calls[0]?.[0]).toMatchObject({
    key: "Tab",
    code: "Tab",
    shiftKey: true,
  });
});

test("moving virtual focus on a select blurs the previous option", async () => {
  const blur = vi.fn();
  const root = mount(() => (
    <ComboboxProvider defaultSelectedValue="Apple">
      <ComboboxSelect />
      <ComboboxPopover>
        <ComboboxItem value="Apple" />
        <ComboboxItem value="Banana" onBlur={blur} />
        <ComboboxItem value="Pear" />
      </ComboboxPopover>
    </ComboboxProvider>
  ));
  const button = root.querySelector("button")!;
  button.focus();
  button.click();
  await settle();
  await settle();
  key(button, "ArrowDown");
  await settle();
  const [, banana, pear] = root.querySelectorAll("[role=option]");
  expect(banana?.hasAttribute("data-focus")).toBe(true);
  expect(blur).not.toHaveBeenCalled();
  key(button, "ArrowDown");
  await settle();
  expect(document.activeElement).toBe(button);
  expect(pear?.hasAttribute("data-focus")).toBe(true);
  expect(banana?.hasAttribute("data-focus-visible")).toBe(false);
  expect(blur).toHaveBeenCalledOnce();
  expect(blur.mock.calls[0]?.[0].relatedTarget).toBe(pear);
});

test("Escape restores the opening selection only after an accepted close", async () => {
  const [cancel, setCancel] = createSignal(true);
  const root = mount(() => (
    <ComboboxProvider
      defaultSelectedValue="Apple"
      selectOnMove
      animated={false}
    >
      <ComboboxSelect />
      <ComboboxPopover
        onClose={(event) => {
          if (cancel()) event.preventDefault();
        }}
      >
        <ComboboxItem id="a" value="Apple" />
        <ComboboxItem id="b" value="Banana" />
      </ComboboxPopover>
    </ComboboxProvider>
  ));
  await settle();
  const button = root.querySelector("button")!;
  button.focus();
  button.click();
  await settle();
  await settle();
  key(button, "ArrowDown");
  await settle();
  expect(button.textContent).toBe("Banana");
  key(button, "Escape");
  await settle();
  expect(button.getAttribute("aria-expanded")).toBe("true");
  expect(button.textContent).toBe("Banana");
  setCancel(false);
  flush();
  key(button, "Escape");
  await settle();
  expect(button.getAttribute("aria-expanded")).toBe("false");
  expect(button.textContent).toBe("Apple");
});

test("a provider accepts stores with an unspecified or mixed selection type", () => {
  const root = mount(() => {
    const store = createComboboxStore();
    const initial = ["a"] as string | string[];
    const mixed = createComboboxStore({ defaultSelectedValue: initial });
    return (
      <>
        <ComboboxProvider store={store}>
          <Combobox />
        </ComboboxProvider>
        <ComboboxProvider store={mixed}>
          <Combobox />
        </ComboboxProvider>
      </>
    );
  });
  expect(root.querySelectorAll("[role=combobox]")).toHaveLength(2);
});

test("the input stays labelled when its store changes", async () => {
  const [second, setSecond] = createSignal(false);
  let next!: ComboboxStore;
  const root = mount(() => {
    const first = createComboboxStore();
    next = createComboboxStore();
    const current = () => (second() ? next : first);
    return (
      <>
        <ComboboxLabel store={current()}>Fruit</ComboboxLabel>
        <Combobox store={current()} autoComplete="both" />
      </>
    );
  });
  const label = root.querySelector("label")!;
  root.querySelector("input")!.focus();
  setSecond(true);
  await settle();
  const input = root.querySelector("input")!;
  expect(next.getState().inputElement).toBe(input);
  expect(label.htmlFor).toBe(input.id);
  expect(next.getState().compositeElement).toBe(input);
  expect(document.activeElement).toBe(input);
});

test("a controlled ID change keeps completion for the same mounted option", async () => {
  const [id, setId] = createSignal("local");
  const [active, setActive] = createSignal<string | null | undefined>(null);
  const root = mount(() => (
    <ComboboxProvider activeId={active()} setActiveId={setActive}>
      <Combobox autoComplete="both" />
      <ComboboxList>
        <ComboboxItem id={id()} value="Apple" />
      </ComboboxList>
    </ComboboxProvider>
  ));
  const input = root.querySelector("input")!;
  type(input, "A");
  await settle();
  key(input, "ArrowDown");
  await settle();
  expect(input.value).toBe("Apple");
  setId("record");
  setActive("record");
  await settle();
  expect(input.getAttribute("aria-activedescendant")).toBe("record");
  expect(input.value).toBe("Apple");
});

test("an already open replacement store gets its own Escape baseline", async () => {
  const [second, setSecond] = createSignal(false);
  let next!: ComboboxStore;
  const root = mount(() => {
    const first = createComboboxStore({
      selectOnMove: true,
      defaultSelectedValue: "Apple",
    });
    next = createComboboxStore({
      selectOnMove: true,
      defaultSelectedValue: "Banana",
    });
    const current = () => (second() ? next : first);
    const props = useComboboxPopover({
      get store() {
        return current();
      },
      hideOnInteractOutside: false,
    });
    return (
      <ComboboxProvider store={current()}>
        <ComboboxSelect />
        <Role {...props}>
          <ComboboxItem value="Apple" />
          <ComboboxItem value="Banana" />
          <ComboboxItem value="Grape" />
        </Role>
      </ComboboxProvider>
    );
  });
  root.querySelector("button")!.click();
  await settle();
  next.show();
  setSecond(true);
  await settle();
  const button = root.querySelector("button")!;
  expect(next.getState().contentElement).toBe(
    root.querySelector("[role=listbox]"),
  );
  button.focus();
  key(button, "End");
  await settle();
  expect(next.getState().selectedValue).toBe("Grape");
  key(button, "Escape");
  await settle();
  expect(next.getState().open).toBe(false);
  expect(next.getState().selectedValue).toBe("Banana");
});

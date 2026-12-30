import { render } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { expect, onTestFinished, test, vi } from "vitest";
import { Group } from "../group/group.tsx";
import { RadioGroupLabel } from "./radio-group-label.tsx";
import { RadioGroup } from "./radio-group.tsx";
import { RadioProvider } from "./radio-provider.tsx";
import { createRadioStore, useRadioStore } from "./radio-store.ts";
import type { RadioStore } from "./radio-store.ts";
import { Radio } from "./radio.tsx";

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

test("uses independent field names and labels, including a composed group", () => {
  const root = mount(() => (
    <form>
      <RadioProvider defaultValue={0}>
        <RadioGroup render={Group}>
          <RadioGroupLabel id="fruit">Fruit</RadioGroupLabel>
          <Radio value={0} />
        </RadioGroup>
      </RadioProvider>
      <RadioProvider defaultValue="pea">
        <RadioGroup aria-label="Vegetable">
          <RadioGroupLabel>Veg</RadioGroupLabel>
          <Radio value="pea" />
        </RadioGroup>
      </RadioProvider>
    </form>
  ));
  const groups = root.querySelectorAll("[role=radiogroup]");
  expect(groups[0]?.getAttribute("aria-labelledby")).toBe("fruit");
  expect(groups[1]?.hasAttribute("aria-labelledby")).toBe(false);
  const inputs = root.querySelectorAll("input");
  const fruit = inputs[0]!;
  const veg = inputs[1]!;
  expect(fruit.name).toBeTruthy();
  expect(fruit.name).not.toBe(veg.name);
  const data = new FormData(root.querySelector("form")!);
  expect(data.get(fruit.name)).toBe("0");
  expect(data.get(veg.name)).toBe("pea");
});

test("arrows wrap and deliver one checked native change, including on a linked store", async () => {
  const change = vi.fn();
  let store!: RadioStore;
  const root = mount(() => {
    store = createRadioStore({ defaultValue: "b" });
    return (
      <RadioProvider store={store}>
        <RadioGroup>
          <Radio
            id="a"
            value="a"
            onChange={(event) =>
              change(event.target.checked, event.target.value)
            }
          />
          <Radio id="b" value="b" />
        </RadioGroup>
        <button type="button">After</button>
      </RadioProvider>
    );
  });
  const a = root.querySelector<HTMLInputElement>("#a")!;
  const b = root.querySelector<HTMLInputElement>("#b")!;
  await expect.poll(() => a.tabIndex).toBe(-1);
  expect(store.getState().activeId).toBe("b");
  b.focus();
  b.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "ArrowRight",
      bubbles: true,
      cancelable: true,
    }),
  );
  flush();
  await expect.poll(() => a.checked).toBe(true);
  expect(document.activeElement).toBe(a);
  expect(store.getState().value).toBe("a");
  root.querySelector("button")!.focus();
  a.focus();
  expect(change.mock.calls).toEqual([[true, "a"]]);
});

test("restores both native radios when a controlled store rejects a change", () => {
  const request = vi.fn();
  const [value, setValue] = createSignal("a");
  const root = mount(() => (
    <RadioProvider value={value()} setValue={request}>
      <RadioGroup>
        <Radio value="a" />
        <Radio value="b" />
      </RadioGroup>
    </RadioProvider>
  ));
  const radios = root.querySelectorAll("input");
  radios[1]!.click();
  flush();
  expect(request.mock.calls).toEqual([["b"]]);
  expect(radios[0]!.checked).toBe(true);
  expect(radios[1]!.checked).toBe(false);
  setValue("b");
  flush();
  expect(radios[1]!.checked).toBe(true);
  expect(request).toHaveBeenCalledTimes(1);
});

test("custom radios ignore repeat clicks and honor a controlled reset", async () => {
  const [value, setValue] = createSignal("a");
  const changes = vi.fn();
  let store!: RadioStore;
  const root = mount(() => {
    store = useRadioStore();
    return (
      <>
        <RadioGroup store={store}>
          <Radio<"button">
            id="a"
            value="a"
            checked={value() === "a"}
            render={(props) => <button {...props} />}
          />
          <Radio<"button">
            id="b"
            value="b"
            checked={value() === "b"}
            render={(props) => <button {...props} />}
            onChange={(event) => {
              changes(event.currentTarget.checked);
              setValue(event.currentTarget.value);
            }}
          />
        </RadioGroup>
        <button id="outside" type="button" />
      </>
    );
  });
  const a = root.querySelector<HTMLButtonElement>("#a")!;
  const b = root.querySelector<HTMLButtonElement>("#b")!;
  await expect.poll(() => store.getState().renderedItems.length).toBe(2);
  expect(b.getAttribute("role")).toBe("radio");
  expect(b.value).toBe("b");
  b.click();
  flush();
  expect(store.getState().value).toBe("b");
  expect(value()).toBe("b");
  b.click();
  flush();
  expect(b.getAttribute("aria-checked")).toBe("true");
  expect(changes.mock.calls).toEqual([[true]]);
  setValue("a");
  flush();
  b.click();
  flush();
  expect(changes.mock.calls).toEqual([[true], [true]]);
  a.focus();
  expect(store.getState().activeId).toBe("a");
  root.querySelector<HTMLElement>("#outside")!.focus();
  expect(store.getState().activeId).toBe("b");
});

test("group disabled stays reactive and takes precedence over individual radios", () => {
  const [disabled, setDisabled] = createSignal(true);
  const root = mount(() => (
    <RadioProvider>
      <RadioGroup disabled={disabled()}>
        <Radio disabled={false} value="a" />
        <Radio<"div"> value="b" render={(props) => <div {...props} />} />
      </RadioGroup>
    </RadioProvider>
  ));
  const native = root.querySelector("input")!;
  const custom = root.querySelector("[role=radio]")!;
  expect(native.disabled).toBe(true);
  expect(custom.getAttribute("aria-disabled")).toBe("true");
  setDisabled(false);
  flush();
  expect(native.disabled).toBe(false);
  expect(custom.hasAttribute("aria-disabled")).toBe(false);
  native.click();
  flush();
  expect(native.checked).toBe(true);
});

test("native radios can repeat a selection after resetting controlled checked props", () => {
  const [selected, setSelected] = createSignal("a");
  const change = vi.fn();
  const root = mount(() => (
    <RadioProvider>
      <RadioGroup>
        <Radio name="field" value="a" checked={selected() === "a"} />
        <Radio
          name="field"
          value="b"
          checked={selected() === "b"}
          onChange={(event) => {
            change(event.target.checked);
            setSelected(event.target.value);
          }}
        />
      </RadioGroup>
    </RadioProvider>
  ));
  const radios = root.querySelectorAll("input");
  radios[1]!.click();
  flush();
  setSelected("a");
  flush();
  expect(radios[0]!.checked).toBe(true);
  radios[1]!.click();
  flush();
  expect(radios[1]!.checked).toBe(true);
  expect(radios[1]!.name).toBe("field");
  expect(change.mock.calls).toEqual([[true], [true]]);
});

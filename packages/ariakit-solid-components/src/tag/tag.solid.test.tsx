import { render } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { createRoot, createSignal, flush, Show } from "solid-js";
import { expect, onTestFinished, test, vi } from "vitest";
import { useCompositeContext } from "../composite/composite-context.tsx";
import {
  useTagContext,
  useTagProviderContext,
  useTagScopedContext,
} from "./tag-context.tsx";
import { TagControl } from "./tag-control.tsx";
import { TagInput } from "./tag-input.tsx";
import { TagLabel } from "./tag-label.tsx";
import { TagList } from "./tag-list.tsx";
import { TagProvider } from "./tag-provider.tsx";
import { TagRemove } from "./tag-remove.tsx";
import { createTagStore, useTagStore } from "./tag-store.ts";
import type { TagStore } from "./tag-store.ts";
import { TagValue } from "./tag-value.tsx";
import { TagValues } from "./tag-values.tsx";
import { Tag } from "./tag.tsx";
import { splitValueByDelimiter } from "./utils.ts";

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

test("controlled drafts and values can decline changes without echoing external updates", () => {
  const [value, setValue] = createSignal("draft");
  const [values, setValues] = createSignal(["one"]);
  const onValue = vi.fn();
  const onValues = vi.fn();
  const store = createRoot((dispose) => {
    onTestFinished(dispose);
    return useTagStore({
      get value() {
        return value();
      },
      get values() {
        return values();
      },
      setValue: onValue,
      setValues: onValues,
    });
  });
  flush();
  store.setValue("rejected");
  store.addValue("two");
  flush();
  expect(store.getState()).toMatchObject({ value: "draft", values: ["one"] });
  setValue("next");
  setValues(["three"]);
  flush();
  expect(store.getState()).toMatchObject({ value: "next", values: ["three"] });
  expect(onValue.mock.calls).toEqual([["rejected"]]);
  expect(onValues.mock.calls).toEqual([[["one", "two"]]]);
});

test("list context shares the composite and follows a replacement parent", async () => {
  let first!: TagStore;
  let second!: TagStore;
  const [switched, setSwitched] = createSignal(false);
  function Item() {
    const tag = useTagContext();
    expect(tag).toBeDefined();
    expect(useCompositeContext()).toBe(tag);
    expect(useTagScopedContext(true)).toBe(tag);
    expect(useTagProviderContext()).toBeUndefined();
    return <Tag id="item" value="one" />;
  }
  const root = mount(() => {
    first = createTagStore({ defaultValue: "first", defaultValues: ["one"] });
    second = createTagStore({ defaultValue: "second", defaultValues: ["two"] });
    return (
      <TagProvider store={switched() ? second : first}>
        <TagLabel>Tags</TagLabel>
        <TagControl>
          <TagList>
            <Item />
          </TagList>
          <TagInput />
        </TagControl>
        <output>
          <TagValue />/<TagValues>{(values) => values.join(",")}</TagValues>
        </output>
      </TagProvider>
    );
  });
  await expect.poll(() => first.item("item")?.value).toBe("one");
  expect(root.querySelector("output")?.textContent).toBe("first/one");
  setSwitched(true);
  flush();
  await expect.poll(() => second.item("item")?.value).toBe("one");
  expect(first.getState().inputElement).toBeNull();
  expect(first.getState().labelElement).toBeNull();
  expect(second.getState().inputElement).toBe(root.querySelector("input"));
  expect(root.querySelector("output")?.textContent).toBe("second/two");
  second.setValue("third");
  second.addValue("four");
  flush();
  expect(root.querySelector("output")?.textContent).toBe("third/two,four");
});

test("updates label associations and removes a detached description", async () => {
  const [id, setId] = createSignal("before");
  const [visible, setVisible] = createSignal(true);
  const root = mount(() => (
    <TagProvider orientation="horizontal">
      <TagLabel id={id()}>Tags</TagLabel>
      <TagControl>
        <TagList>
          <Tag value="one">
            <Show when={visible()}>
              <TagRemove id="remove" />
            </Show>
          </Tag>
        </TagList>
        <TagInput id={id() + "-input"} />
      </TagControl>
    </TagProvider>
  ));
  const tag = root.querySelector('[role="option"]')!;
  const list = root.querySelector('[role="listbox"]')!;
  expect(tag.getAttribute("aria-describedby")).toBe("remove");
  expect(list.getAttribute("aria-orientation")).toBe("horizontal");
  expect(list.getAttribute("aria-labelledby")).toBe("before");
  setVisible(false);
  setId("after");
  flush();
  expect(tag.hasAttribute("aria-describedby")).toBe(false);
  await expect.poll(() => list.getAttribute("aria-labelledby")).toBe("after");
  expect(root.querySelector("label")?.htmlFor).toBe("after-input");
});

test("a nested remove control tracks its tag value and honors event cancellation", () => {
  const [value, setValue] = createSignal("one");
  const [cancel, setCancel] = createSignal(true);
  let store!: TagStore;
  const root = mount(() => {
    store = createTagStore({ defaultValues: ["one", "two"] });
    return (
      <TagControl store={store}>
        <TagList>
          <Tag value={value()} removeOnKeyPress={false}>
            {value()}
            <TagRemove
              onClick={(event) => {
                if (cancel()) event.preventDefault();
              }}
            />
          </Tag>
        </TagList>
        <TagInput />
      </TagControl>
    );
  });
  const tag = root.querySelector<HTMLElement>('[role="option"]')!;
  const remove = tag.querySelector("span")!;
  tag.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Delete", bubbles: true }),
  );
  remove.click();
  expect(store.getState().values).toEqual(["one", "two"]);
  setCancel(false);
  setValue("two");
  flush();
  remove.click();
  expect(store.getState().values).toEqual(["one"]);
  expect(document.activeElement).toBe(root.querySelector("input"));
});

test("input callbacks receive parsed values and can veto commits and deletion", () => {
  let store!: TagStore;
  const onChange = vi.fn((_values: string[]) => false);
  const onPaste = vi.fn((_values: string[]) => false);
  const root = mount(() => {
    store = createTagStore({ defaultValues: ["one"] });
    return (
      <TagInput
        store={store}
        addValueOnChange={(event) => onChange(event.values)}
        addValueOnPaste={(event) => onPaste(event.values)}
        removeOnBackspace={false}
      />
    );
  });
  const input = root.querySelector("input")!;
  input.value = "abc, def,";
  input.dispatchEvent(new InputEvent("input", { bubbles: true }));
  const clipboardData = new DataTransfer();
  clipboardData.setData("text", "two; three");
  input.dispatchEvent(
    new ClipboardEvent("paste", { bubbles: true, clipboardData }),
  );
  input.setSelectionRange(0, 0);
  input.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Backspace", bubbles: true }),
  );
  flush();
  expect(onChange).toHaveBeenCalledWith(["abc", "def"]);
  expect(onPaste).toHaveBeenCalledWith(["two", "three"]);
  expect(store.getState()).toMatchObject({
    value: "abc, def,",
    values: ["one"],
  });
});

test("delimiter precedence, literal metacharacters and empty regex matches", () => {
  expect(splitValueByDelimiter("one,two three", [/\s/, ","])).toEqual([
    "one,two",
    "three",
  ]);
  expect(splitValueByDelimiter("++one+two+", ["+"])).toEqual([
    "one",
    "two",
    "",
  ]);
  expect(splitValueByDelimiter("abc", [/x*/])).toEqual(["a", "b", "c"]);
});

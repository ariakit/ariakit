import { render } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { expect, onTestFinished, test, vi } from "vitest";
import { CompositeContainer } from "./composite-container.tsx";
import { CompositeGroupLabel } from "./composite-group-label.tsx";
import { CompositeGroup } from "./composite-group.tsx";
import { CompositeHover } from "./composite-hover.tsx";
import { CompositeInput } from "./composite-input.tsx";
import { CompositeItem } from "./composite-item.tsx";
import { CompositeProvider } from "./composite-provider.tsx";
import type { CompositeRendererItem } from "./composite-renderer.tsx";
import { CompositeRenderer } from "./composite-renderer.tsx";
import { CompositeRow } from "./composite-row.tsx";
import { CompositeSeparator } from "./composite-separator.tsx";
import { createCompositeStore } from "./composite-store.ts";
import type { CompositeStore } from "./composite-store.ts";
import { CompositeTypeahead } from "./composite-typeahead.tsx";
import { Composite } from "./composite.tsx";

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

function press(
  node: HTMLElement,
  key: string,
  options: KeyboardEventInit = {},
) {
  const event = new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    key,
    ...options,
  });
  node.dispatchEvent(event);
  flush();
  return event;
}

test("a provider shares row metadata, group labels and orientation", async () => {
  const [horizontal, setHorizontal] = createSignal(true);
  const [id, setId] = createSignal("row");
  let store!: CompositeStore;
  const root = mount(() => {
    store = createCompositeStore();
    return (
      <CompositeProvider
        store={store}
        orientation={horizontal() ? "horizontal" : "vertical"}
      >
        <Composite>
          <CompositeGroup>
            <CompositeGroupLabel id="name">Colors</CompositeGroupLabel>
            <CompositeRow id={id()} aria-setsize={7} aria-posinset={3}>
              <CompositeItem id="lime">Lime</CompositeItem>
              <CompositeItem id="orange">Orange</CompositeItem>
            </CompositeRow>
            <CompositeSeparator />
          </CompositeGroup>
        </Composite>
      </CompositeProvider>
    );
  });
  await expect.poll(() => store.item("lime")?.rowId).toBe("row");
  expect(
    root
      .querySelector('[role="group"][aria-labelledby]')
      ?.getAttribute("aria-labelledby"),
  ).toBe("name");
  expect(root.querySelector("hr")?.getAttribute("aria-orientation")).toBe(
    "vertical",
  );
  expect(root.querySelector("#row")?.hasAttribute("aria-posinset")).toBe(false);
  await expect
    .poll(() => root.querySelector("#orange")?.getAttribute("aria-posinset"))
    .toBe("4");
  expect(root.querySelector("#orange")?.getAttribute("aria-setsize")).toBe("7");
  setId("other-row");
  setHorizontal(false);
  flush();
  await expect.poll(() => store.item("lime")?.rowId).toBe("other-row");
  expect(root.querySelector("hr")?.getAttribute("aria-orientation")).toBe(
    "horizontal",
  );
});

test("typeahead captures keys before child handlers and cycles matching enabled items", async () => {
  let store!: CompositeStore;
  const [enabled, setEnabled] = createSignal(true);
  const prevented = vi.fn();
  const root = mount(() => {
    store = createCompositeStore({
      defaultActiveId: null,
      defaultItems: [
        { id: "off", children: "Orange", disabled: true },
        { id: "first", typeaheadText: "Ólive" },
        { id: "last", children: "Onion" },
      ],
    });
    return (
      <CompositeTypeahead
        store={store}
        typeahead={enabled()}
        onKeyDownCapture={(event) => {
          if (event.key === "x") event.preventDefault();
        }}
      >
        <button
          type="button"
          onKeyDown={(event) => prevented(event.defaultPrevented)}
        >
          Onion
        </button>
        <input />
      </CompositeTypeahead>
    );
  });
  const node = root.firstElementChild as HTMLElement;
  const button = root.querySelector("button")!;
  onTestFinished(
    store.renderItem({ id: "last", element: button, children: "Onion" }),
  );
  await expect.poll(() => store.item("last")?.element).toBe(button);
  expect(press(node, "o").defaultPrevented).toBe(true);
  expect(store.getState().activeId).toBe("first");
  press(button, "o");
  expect(prevented).toHaveBeenCalledWith(true);
  expect(store.getState().activeId).toBe("last");
  press(node, "n");
  expect(store.getState().activeId).toBe("last");
  expect(press(root.querySelector("input")!, "o").defaultPrevented).toBe(false);
  setEnabled(false);
  flush();
  expect(press(node, "o").defaultPrevented).toBe(false);
  expect(press(node, "x").defaultPrevented).toBe(true);
});

test("renderer keeps live ARIA positions when nested groups change", () => {
  const [count, setCount] = createSignal(2);
  const [start, setStart] = createSignal(1);
  const root = mount(() => (
    <CompositeRenderer
      items={[
        { id: "group", items: Array.from({ length: count() }, (_, i) => i) },
        { id: "last" },
      ]}
      initialItems={2}
      itemSize={25}
      scrollElement={null}
      aria-posinset={start()}
    >
      {(item) => (
        <div
          id={item.id}
          ref={item.ref}
          style={item.style}
          aria-posinset={item["aria-posinset"]}
          aria-setsize={item["aria-setsize"]}
        />
      )}
    </CompositeRenderer>
  ));
  const last = root.querySelector("#last")!;
  expect(last.getAttribute("aria-posinset")).toBe("3");
  expect(last.getAttribute("aria-setsize")).toBe("3");
  setCount(4);
  setStart(3);
  flush();
  expect(root.querySelector("#last")).toBe(last);
  expect(last.getAttribute("aria-posinset")).toBe("7");
  expect(last.getAttribute("aria-setsize")).toBe("5");
});

test("hover ignores stationary pointer events and avoids clearing focus between items", () => {
  let store!: CompositeStore;
  const root = mount(() => {
    store = createCompositeStore({ defaultActiveId: null });
    return (
      <>
        <CompositeHover store={store} id="first" />
        <CompositeHover store={store} id="second">
          <span />
        </CompositeHover>
      </>
    );
  });
  const first = root.querySelector("#first")!;
  first.dispatchEvent(
    new MouseEvent("mousemove", { bubbles: true, screenX: 20 }),
  );
  expect(store.getState().activeId).toBe("first");
  first.dispatchEvent(
    new MouseEvent("mouseleave", { relatedTarget: root.querySelector("span") }),
  );
  expect(store.getState().activeId).toBe("first");
  first.dispatchEvent(new MouseEvent("mouseleave", { relatedTarget: root }));
  expect(store.getState().activeId).toBeNull();
  first.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  first.dispatchEvent(
    new MouseEvent("mousemove", { bubbles: true, screenX: 20 }),
  );
  expect(store.getState().activeId).toBeNull();
});

test("a container enters the editable control and returns on Escape, respecting composition", async () => {
  const root = mount(() => {
    const store = createCompositeStore();
    return (
      <CompositeContainer store={store} tabindex={0}>
        <input value="Edit me" />
      </CompositeContainer>
    );
  });
  const container = root.firstElementChild as HTMLElement;
  const input = root.querySelector("input")!;
  container.focus();
  press(container, "a", { isComposing: true });
  await Promise.resolve();
  expect(document.activeElement).toBe(container);
  press(container, "a");
  await Promise.resolve();
  expect(document.activeElement).toBe(input);
  expect([input.selectionStart, input.selectionEnd]).toEqual([0, 7]);
  press(input, "Escape");
  await Promise.resolve();
  expect(document.activeElement).toBe(container);
});

test("input consumes arrow keys until its cursor reaches the edge", () => {
  const onKeyDown = vi.fn();
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  onTestFinished(() => {
    warn.mockRestore();
  });
  const root = mount(() => (
    <div onKeyDown={onKeyDown}>
      <CompositeInput value="abc" />
    </div>
  ));
  const input = root.querySelector("input")!;
  input.focus();
  expect([input.selectionStart, input.selectionEnd]).toEqual([0, 3]);
  input.setSelectionRange(1, 1);
  press(input, "ArrowRight");
  press(input, "ArrowLeft");
  expect(onKeyDown).not.toHaveBeenCalled();
  input.setSelectionRange(3, 3);
  press(input, "ArrowRight");
  expect(onKeyDown).toHaveBeenCalledTimes(1);
});

test("renderer persists enabled edges and the closest ancestor of the active item", () => {
  let store!: CompositeStore;
  const root = mount(() => {
    store = createCompositeStore({ defaultActiveId: "section/sub/leaf" });
    return (
      <CompositeRenderer<CompositeRendererItem>
        store={store}
        items={[
          { id: "disabled", disabled: true },
          { id: "first" },
          { id: "section" },
          { id: "section/sub" },
          { id: "other", items: [{ id: "leaf" }] },
          { id: "last" },
        ]}
        itemSize={25}
        scrollElement={null}
      >
        {(item) => <div data-id={item.id} ref={item.ref} style={item.style} />}
      </CompositeRenderer>
    );
  });
  const ids = () =>
    Array.from(
      root.querySelectorAll<HTMLElement>("[data-id]"),
      (node) => node.dataset.id,
    );
  expect(ids()).toEqual(["first", "section/sub", "last"]);
  store.setActiveId("leaf");
  flush();
  expect(ids()).toEqual(["first", "other", "last"]);
});

test("a provider reconnects descendants when its source store changes", async () => {
  const [swap, setSwap] = createSignal(false);
  let first!: CompositeStore;
  let second!: CompositeStore;
  const root = mount(() => {
    first = createCompositeStore();
    second = createCompositeStore();
    return (
      <CompositeProvider store={swap() ? second : first}>
        <Composite>
          <CompositeItem id="child" />
        </Composite>
      </CompositeProvider>
    );
  });
  await expect
    .poll(() => first.item("child")?.element)
    .toBe(root.querySelector("#child"));
  setSwap(true);
  flush();
  await expect
    .poll(() => second.item("child")?.element)
    .toBe(root.querySelector("#child"));
  expect(first.item("child")).toBeNull();
});

test("numeric lists expose positions for the first and last persistent items", () => {
  const root = mount(() => (
    <CompositeRenderer
      items={1000}
      itemSize={20}
      scrollElement={null}
      aria-posinset={6}
    >
      {(item) => (
        <div
          ref={item.ref}
          style={item.style}
          aria-setsize={item["aria-setsize"]}
          aria-posinset={item["aria-posinset"]}
        />
      )}
    </CompositeRenderer>
  ));
  const rows = root.querySelectorAll("[aria-setsize]");
  expect(Array.from(rows, (row) => row.getAttribute("aria-posinset"))).toEqual([
    "6",
    "1005",
  ]);
  expect(rows[1]?.getAttribute("aria-setsize")).toBe("1000");
});

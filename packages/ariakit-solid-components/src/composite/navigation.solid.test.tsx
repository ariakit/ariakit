import { render } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { expect, onTestFinished, test, vi } from "vitest";
import { Focusable } from "../focusable/focusable.tsx";
import { getKeyboardEventSource } from "./__keyboard-event-proxy.ts";
import { CompositeItem } from "./composite-item.tsx";
import { createCompositeStore } from "./composite-store.ts";
import type { CompositeStore } from "./composite-store.ts";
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

function key(node: Element, key: string, init?: KeyboardEventInit) {
  const event = new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  node.dispatchEvent(event);
  flush();
  return event;
}

test("proxies one cancellable key through capture, item, and container in order", async () => {
  const events: string[] = [];
  let source: Event | undefined;
  let cancelCapture = false;
  const root = mount(() => {
    const store = createCompositeStore({ virtualFocus: true });
    return (
      <Composite
        store={store}
        id="toolbar"
        onKeyDownCapture={(event) => {
          events.push("capture " + event.target.id);
          if (cancelCapture) event.preventDefault();
        }}
        onKeyDown={(event) => events.push("bubble " + event.target.id)}
      >
        <CompositeItem
          id="one"
          onKeyDown={[
            (label, event) => {
              events.push(label);
              source = getKeyboardEventSource(event);
              event.preventDefault();
            },
            "item",
          ]}
        />
        <CompositeItem id="two" />
      </Composite>
    );
  });
  const toolbar = root.querySelector<HTMLElement>("#toolbar")!;
  const first = root.querySelector<HTMLElement>("#one")!;
  await expect
    .poll(() => toolbar.getAttribute("aria-activedescendant"))
    .toBe("one");
  toolbar.focus();
  await expect.poll(() => first.hasAttribute("data-focus")).toBe(true);
  const event = key(toolbar, "ArrowRight");
  expect(source).toBe(event);
  expect(event.defaultPrevented).toBe(true);
  expect(events).toEqual([
    "capture toolbar",
    "capture one",
    "item",
    "bubble one",
  ]);
  expect(toolbar.getAttribute("aria-activedescendant")).toBe("one");
  events.length = 0;
  cancelCapture = true;
  key(toolbar, "ArrowRight");
  expect(events).toEqual(["capture toolbar", "bubble toolbar"]);
});

test("virtual focus blurs the previous item before focus and suppresses the handoff", async () => {
  const events: string[] = [];
  const record: JSX.FocusEventHandler<HTMLElement, FocusEvent> = (event) => {
    events.push(
      [
        event.type,
        event.currentTarget.id,
        event.target.id,
        (event.relatedTarget as Element)?.id,
      ].join(" "),
    );
  };
  const handlers = { onFocus: record, onBlur: record };
  const root = mount(() => {
    const store = createCompositeStore({ virtualFocus: true });
    return (
      <Composite id="toolbar" store={store} {...handlers}>
        <CompositeItem id="one" {...handlers} />
        <CompositeItem id="two" {...handlers} />
      </Composite>
    );
  });
  const toolbar = root.querySelector<HTMLElement>("#toolbar")!;
  await expect
    .poll(() => toolbar.getAttribute("aria-activedescendant"))
    .toBe("one");
  toolbar.focus();
  await expect.poll(() => events.length).toBe(3);
  events.length = 0;
  key(toolbar, "ArrowRight");
  await expect
    .poll(() => events)
    .toEqual([
      "blur one one two",
      "blur toolbar one two",
      "focus two two toolbar",
      "focus toolbar two toolbar",
    ]);
  expect(document.activeElement).toBe(toolbar);
  expect(toolbar.getAttribute("aria-activedescendant")).toBe("two");
});

test("a cancelled focus event keeps DOM focus on the virtual item", async () => {
  let store!: CompositeStore;
  const root = mount(() => {
    store = createCompositeStore({ virtualFocus: true });
    return (
      <Composite store={store}>
        <CompositeItem id="one" />
        <CompositeItem id="two" onFocus={(event) => event.preventDefault()} />
      </Composite>
    );
  });
  const second = root.querySelector<HTMLElement>("#two")!;
  await expect.poll(() => store.getState().activeId).toBe("one");
  second.focus();
  flush();
  expect(document.activeElement).toBe(second);
  expect(store.getState().activeId).toBe("one");
});

test("a composition skips virtual item focus and ignores placeholder key events", async () => {
  const focus = vi.fn();
  const press = vi.fn();
  let store!: CompositeStore;
  const root = mount(() => {
    store = createCompositeStore({ virtualFocus: true });
    return (
      <Composite store={store} onCompositionStart={() => store.move("two")}>
        <CompositeItem id="one" />
        <CompositeItem id="two" onFocus={focus} onKeyDown={press} />
      </Composite>
    );
  });
  const toolbar = root.firstElementChild as HTMLElement;
  await expect.poll(() => store.getState().activeId).toBe("one");
  toolbar.focus();
  await Promise.resolve();
  toolbar.dispatchEvent(
    new CompositionEvent("compositionstart", { bubbles: true }),
  );
  flush();
  await expect
    .poll(() => toolbar.getAttribute("aria-activedescendant"))
    .toBe("two");
  key(toolbar, "Process");
  key(toolbar, "Unidentified");
  key(toolbar, "ArrowLeft", { isComposing: true });
  toolbar.dispatchEvent(
    new CompositionEvent("compositionend", { bubbles: true }),
  );
  flush();
  expect(focus).not.toHaveBeenCalled();
  expect(press).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(toolbar);
});

test("a pending move cannot take focus back after focus leaves", async () => {
  const [show, setShow] = createSignal(false);
  let store!: CompositeStore;
  const root = mount(() => {
    store = createCompositeStore();
    return (
      <>
        <Composite store={store}>
          <CompositeItem id="one" />
          {show() && <CompositeItem id="late" />}
        </Composite>
        <button type="button" id="outside" />
      </>
    );
  });
  await expect.poll(() => store.getState().activeId).toBe("one");
  root.querySelector<HTMLElement>("#one")!.focus();
  store.move("late");
  flush();
  const outside = root.querySelector<HTMLElement>("#outside")!;
  outside.focus();
  setShow(true);
  flush();
  await expect.poll(() => store.item("late")?.element?.isConnected).toBe(true);
  expect(document.activeElement).toBe(outside);
});

test("roving navigation follows live disabled state and the active item's new id", async () => {
  const [disabled, setDisabled] = createSignal(true);
  const [name, setName] = createSignal("one");
  let store!: CompositeStore;
  const root = mount(() => {
    store = createCompositeStore();
    return (
      <Composite store={store}>
        <CompositeItem id={name()} />
        <CompositeItem id="two" disabled={disabled()} />
        <CompositeItem id="three" />
      </Composite>
    );
  });
  const first = root.querySelector<HTMLElement>("#one")!;
  const second = root.querySelector<HTMLElement>("#two")!;
  await expect.poll(() => store.getState().renderedItems.length).toBe(3);
  first.focus();
  expect(first.tabIndex).toBe(0);
  expect(store.next()).toBe("three");
  setName("renamed");
  setDisabled(false);
  flush();
  await expect.poll(() => store.getState().activeId).toBe("renamed");
  await expect.poll(() => store.next()).toBe("two");
  key(first, "ArrowRight");
  await expect.poll(() => document.activeElement).toBe(second);
  expect(first.tabIndex).toBe(-1);
  expect(second.tabIndex).toBe(0);
});

test("navigation follows the accessibility override of a rendered Focusable", async () => {
  const [accessible, setAccessible] = createSignal(false);
  let store!: CompositeStore;
  mount(() => {
    store = createCompositeStore();
    return (
      <Composite store={store}>
        <CompositeItem id="one" />
        <CompositeItem<"div">
          id="two"
          disabled
          render={(props) => (
            <Focusable {...props} accessibleWhenDisabled={accessible()} />
          )}
        />
        <CompositeItem id="three" />
      </Composite>
    );
  });
  await expect.poll(() => store.getState().renderedItems.length).toBe(3);
  expect(store.next()).toBe("three");
  setAccessible(true);
  flush();
  await expect.poll(() => store.next()).toBe("two");
  setAccessible(false);
  flush();
  await expect.poll(() => store.next()).toBe("three");
});

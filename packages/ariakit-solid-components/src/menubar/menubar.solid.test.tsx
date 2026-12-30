import { render } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { expect, onTestFinished, test } from "vitest";
import { useCompositeScopedContext } from "../composite/composite-context.tsx";
import { CompositeItem } from "../composite/composite-item.tsx";
import {
  useMenubarContext,
  useMenubarProviderContext,
  useMenubarScopedContext,
} from "./menubar-context.tsx";
import { MenubarProvider } from "./menubar-provider.tsx";
import { createMenubarStore, useMenubarStore } from "./menubar-store.ts";
import type { MenubarStore } from "./menubar-store.ts";
import { Menubar } from "./menubar.tsx";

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

test("composite and orientation determine the default menubar attributes", () => {
  const [composite, setComposite] = createSignal(true);
  const [orientation, setOrientation] = createSignal<"vertical" | "both">(
    "vertical",
  );
  const root = mount(() => (
    <Menubar composite={composite()} orientation={orientation()} />
  ));
  const bar = root.firstElementChild!;
  expect(bar.getAttribute("role")).toBe("menubar");
  expect(bar.getAttribute("aria-orientation")).toBe("vertical");
  setOrientation("both");
  flush();
  expect(bar.hasAttribute("aria-orientation")).toBe(false);
  setComposite(false);
  setOrientation("vertical");
  flush();
  expect(bar.hasAttribute("role")).toBe(false);
  expect(bar.hasAttribute("aria-orientation")).toBe(false);
});

test("nested menubars have independent composite scopes and follow a replacement provider store", async () => {
  let first!: MenubarStore;
  let second!: MenubarStore;
  let replace!: () => void;
  let outer!: MenubarStore;
  let inner!: MenubarStore;
  function Item(props: { nested?: boolean }) {
    const store = useMenubarScopedContext(true)!;
    expect(store).toBe(useMenubarContext());
    expect(store).toBe(useCompositeScopedContext(true));
    expect(useMenubarProviderContext()).toBeUndefined();
    if (props.nested) inner = store;
    else outer = store;
    return <CompositeItem id={props.nested ? "inner" : "outer"} />;
  }
  const root = mount(() => {
    first = createMenubarStore();
    second = useMenubarStore({ orientation: "vertical" });
    const [current, setCurrent] = createSignal(first);
    replace = () => setCurrent(second);
    return (
      <MenubarProvider store={current()}>
        <Menubar>
          <Item />
          <Menubar>
            <Item nested />
          </Menubar>
        </Menubar>
      </MenubarProvider>
    );
  });
  await expect.poll(() => first.getState().activeId).toBe("outer");
  expect(outer).not.toBe(inner);
  expect(outer.getState().focusLoop).toBe(true);
  expect(first.item("inner")).toBeNull();
  expect(inner.getState().activeId).toBe("inner");
  replace();
  flush();
  await expect.poll(() => second.getState().activeId).toBe("outer");
  expect(first.item("outer")).toBeNull();
  const bars = root.querySelectorAll("[role=menubar]");
  expect(bars[0]?.getAttribute("aria-orientation")).toBe("vertical");
  expect(bars[1]?.getAttribute("aria-orientation")).toBe("horizontal");
});

test("horizontal navigation follows RTL and wraps unless focusLoop is disabled", async () => {
  const [loop, setLoop] = createSignal(true);
  const root = mount(() => (
    <Menubar rtl focusLoop={loop()}>
      <CompositeItem id="file">File</CompositeItem>
      <CompositeItem id="edit">Edit</CompositeItem>
      <CompositeItem id="view">View</CompositeItem>
    </Menubar>
  ));
  const file = root.querySelector<HTMLButtonElement>("#file")!;
  const view = root.querySelector<HTMLButtonElement>("#view")!;
  await expect.poll(() => view.tabIndex).toBe(-1);
  function moveRight() {
    const event = new KeyboardEvent("keydown", {
      key: "ArrowRight",
      bubbles: true,
      cancelable: true,
    });
    file.dispatchEvent(event);
    flush();
    return event.defaultPrevented;
  }
  file.focus();
  expect(moveRight()).toBe(true);
  await expect.poll(() => document.activeElement).toBe(view);
  setLoop(false);
  flush();
  file.focus();
  expect(moveRight()).toBe(false);
  expect(document.activeElement).toBe(file);
});

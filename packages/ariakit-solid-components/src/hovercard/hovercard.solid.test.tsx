import { render } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { createRoot, createSignal, flush } from "solid-js";
import { expect, onTestFinished, test, vi } from "vitest";
import { usePopoverScopedContext } from "../popover/popover-context.tsx";
import { HovercardAnchor } from "./hovercard-anchor.tsx";
import { HovercardArrow } from "./hovercard-arrow.tsx";
import {
  useHovercardContext,
  useHovercardProviderContext,
  useHovercardScopedContext,
} from "./hovercard-context.tsx";
import { HovercardDescription } from "./hovercard-description.tsx";
import { HovercardDisclosure } from "./hovercard-disclosure.tsx";
import { HovercardDismiss } from "./hovercard-dismiss.tsx";
import { HovercardHeading } from "./hovercard-heading.tsx";
import { HovercardProvider } from "./hovercard-provider.tsx";
import type { HovercardStore } from "./hovercard-store.ts";
import { createHovercardStore, useHovercardStore } from "./hovercard-store.ts";
import { Hovercard } from "./hovercard.tsx";

function mount(content: () => JSX.Element) {
  const root = document.createElement("div");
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

function move(node: Element, x: number) {
  node.dispatchEvent(
    new MouseEvent("mousemove", {
      bubbles: true,
      cancelable: true,
      screenX: x,
      clientX: x,
    }),
  );
  flush();
}

test("the disclosure reveals keyboard access, labels the card and restores focus to the anchor", async () => {
  let store!: HovercardStore;
  function Content() {
    store = useHovercardContext()!;
    expect(useHovercardScopedContext()).toBe(store);
    expect(usePopoverScopedContext()).toBe(store);
    expect(useHovercardProviderContext()).toBeUndefined();
    return (
      <>
        <HovercardArrow />
        <HovercardHeading>Profile</HovercardHeading>
        <HovercardDescription>Details</HovercardDescription>
        <HovercardDismiss>Close</HovercardDismiss>
      </>
    );
  }
  const root = mount(() => (
    <HovercardProvider animated={false}>
      <HovercardAnchor href="#profile">Profile</HovercardAnchor>
      <HovercardDisclosure aria-label="More" />
      <Hovercard unmountOnHide>
        <Content />
      </Hovercard>
    </HovercardProvider>
  ));
  const anchor = root.querySelector("a")!;
  const disclosure = root.querySelector("button")!;
  expect(disclosure.style.clipPath).toBe("inset(50%)");
  expect(disclosure.querySelector("polyline")).not.toBeNull();
  anchor.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Tab", bubbles: true }),
  );
  anchor.focus();
  await settle();
  await settle();
  expect(disclosure.style.clipPath).toBe("");
  disclosure.focus();
  disclosure.click();
  await settle();
  const card = root.querySelector<HTMLElement>("[role=dialog]")!;
  expect(store.getState().anchorElement).toBe(anchor);
  expect(store.getState().arrowElement).toBe(card.querySelector("div"));
  expect(card.getAttribute("aria-labelledby")).toBe(
    card.querySelector("h1")!.id,
  );
  expect(card.getAttribute("aria-describedby")).toBe(
    card.querySelector("p")!.id,
  );
  expect(disclosure.getAttribute("aria-expanded")).toBe("true");
  expect(document.activeElement).toBe(card.querySelector("button"));
  card.querySelector("button")!.click();
  await settle();
  expect(store.getState().autoFocusOnShow).toBe(false);
  expect(card.isConnected).toBe(false);
  expect(document.activeElement).toBe(anchor);
});

test("controlled timeout, placement and visibility follow a new parent store", () => {
  const [second, setSecond] = createSignal(false);
  const [timeout, setTimeoutProp] = createSignal(80);
  const setOpen = vi.fn();
  const { first, next, store } = createRoot((dispose) => {
    onTestFinished(dispose);
    const first = createHovercardStore({ showTimeout: 10 });
    const next = createHovercardStore({ showTimeout: 30, placement: "right" });
    const store = useHovercardStore({
      get store() {
        return second() ? next : first;
      },
      get timeout() {
        return timeout();
      },
      setOpen,
    });
    return { first, next, store };
  });
  flush();
  expect(store.getState().showTimeout).toBe(10);
  setSecond(true);
  setTimeoutProp(100);
  flush();
  expect(store.getState()).toMatchObject({
    placement: "right",
    showTimeout: 30,
    timeout: 100,
  });
  store.show();
  flush();
  expect(setOpen).toHaveBeenCalledExactlyOnceWith(true);
  expect(first.getState().open).toBe(false);
  expect(next.getState().open).toBe(true);
});

test("click blocks hover until leave and focus cancels a pending outside hide", async () => {
  let store!: HovercardStore;
  const onMove = vi.fn();
  const root = mount(() => {
    store = createHovercardStore({ timeout: 0, animated: false });
    return (
      <>
        <HovercardAnchor store={store} hideOnClick onMouseMove={onMove}>
          Open
        </HovercardAnchor>
        <Hovercard store={store}>
          <button>Details</button>
        </Hovercard>
      </>
    );
  });
  const anchor = root.querySelector("a")!;
  move(anchor, 40);
  await settle();
  expect(store.getState().open).toBe(true);
  expect(onMove).toHaveBeenCalledOnce();
  const button = root.querySelector("button")!;
  expect(document.activeElement).not.toBe(button);
  anchor.click();
  flush();
  move(anchor, 42);
  expect(store.getState().open).toBe(false);
  anchor.dispatchEvent(new MouseEvent("mouseleave"));
  move(anchor, 44);
  await settle();
  expect(store.getState().open).toBe(true);
  move(document.body, 400);
  button.focus();
  await new Promise((resolve) => setTimeout(resolve, 10));
  expect(store.getState().open).toBe(true);
  button.blur();
  move(document.body, 500);
  await vi.waitFor(() => expect(store.getState().open).toBe(false));
});

test("delayed shows are canceled by leave, disabling, and removing the anchor", async () => {
  let store!: HovercardStore;
  const [disabled, setDisabled] = createSignal(false);
  const [present, setPresent] = createSignal(true);
  const root = mount(() => {
    store = createHovercardStore({ showTimeout: 10 });
    return (
      <>
        {present() && (
          <HovercardAnchor store={store} disabled={disabled()}>
            Open
          </HovercardAnchor>
        )}
      </>
    );
  });
  const anchor = root.querySelector("a")!;
  move(anchor, 10);
  anchor.dispatchEvent(new MouseEvent("mouseleave"));
  await new Promise((resolve) => setTimeout(resolve, 25));
  expect(store.getState().open).toBe(false);
  move(anchor, 12);
  setDisabled(true);
  flush();
  await new Promise((resolve) => setTimeout(resolve, 25));
  expect(store.getState().open).toBe(false);
  setDisabled(false);
  flush();
  move(anchor, 14);
  setPresent(false);
  flush();
  await new Promise((resolve) => setTimeout(resolve, 25));
  expect(store.getState().open).toBe(false);
  expect(store.getState().anchorElement).toBeNull();
});

test("scroll hover follows a stationary mouse but stops after a key press", async () => {
  let store!: HovercardStore;
  const canHover = vi.fn(() => true);
  const showOnHover = vi.fn(() => true);
  const root = mount(() => {
    store = createHovercardStore({ timeout: 0 });
    return (
      <>
        <HovercardAnchor
          store={store}
          hoverOnScroll={canHover}
          showOnHover={showOnHover}
          style={{
            position: "fixed",
            top: "10px",
            left: "100px",
            width: "40px",
            height: "30px",
          }}
        >
          Open
        </HovercardAnchor>
        <Hovercard store={store} gutter={30}>
          Details
        </Hovercard>
      </>
    );
  });
  const anchor = root.querySelector("a")!;
  document.body.dispatchEvent(
    new PointerEvent("pointermove", {
      bubbles: true,
      pointerType: "mouse",
      clientX: 20,
      clientY: 20,
    }),
  );
  function scroll(left: string) {
    anchor.style.left = left;
    document.dispatchEvent(new Event("scroll"));
    flush();
  }
  scroll("10px");
  await settle();
  expect(canHover).toHaveBeenCalled();
  expect(showOnHover).not.toHaveBeenCalled();
  expect(store.getState().open).toBe(true);
  scroll("100px");
  await vi.waitFor(() => expect(store.getState().open).toBe(false));
  document.body.dispatchEvent(
    new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
  );
  scroll("10px");
  expect(store.getState().open).toBe(false);
});

test("hover intent blocks moves toward the card and replays the move when the mouse stops", async () => {
  let store!: HovercardStore;
  const duringGap = vi.fn();
  const root = mount(() => {
    store = createHovercardStore({ timeout: 0 });
    return (
      <>
        <HovercardAnchor store={store}>Open</HovercardAnchor>
        <div id="gap" onMouseMove={duringGap} />
        <Hovercard store={store}>Details</Hovercard>
      </>
    );
  });
  const anchor = root.querySelector("a")!;
  move(anchor, 15);
  await settle();
  const card = store.getState().contentElement!;
  const rect = vi
    .spyOn(card, "getBoundingClientRect")
    .mockReturnValue(new DOMRect(100, 0, 50, 50));
  onTestFinished(() => rect.mockRestore());
  move(anchor, 20);
  move(root.querySelector("#gap")!, 70);
  expect(duringGap).not.toHaveBeenCalled();
  expect(store.getState().open).toBe(true);
  await vi.waitFor(() => expect(duringGap).toHaveBeenCalledOnce());
  await vi.waitFor(() => expect(store.getState().open).toBe(false));
});

test("a nested portal keeps its parent open while hovered or focused", async () => {
  let parent!: HovercardStore;
  let child!: HovercardStore;
  mount(() => {
    parent = createHovercardStore({ timeout: 0, defaultOpen: true });
    child = createHovercardStore({ timeout: 0, defaultOpen: true });
    return (
      <>
        <HovercardAnchor store={parent}>Parent</HovercardAnchor>
        <Hovercard store={parent}>
          <HovercardAnchor store={child}>Child</HovercardAnchor>
          <Hovercard store={child} portal>
            <button>Child action</button>
          </Hovercard>
        </Hovercard>
      </>
    );
  });
  await settle();
  const inner = child.getState().contentElement!;
  expect(parent.getState().contentElement?.contains(inner)).toBe(false);
  move(inner, 52);
  await new Promise((resolve) => setTimeout(resolve, 10));
  expect(parent.getState().open).toBe(true);
  inner.querySelector("button")!.focus();
  move(document.body, 350);
  await new Promise((resolve) => setTimeout(resolve, 10));
  expect(parent.getState().open).toBe(true);
  expect(child.getState().open).toBe(true);
});

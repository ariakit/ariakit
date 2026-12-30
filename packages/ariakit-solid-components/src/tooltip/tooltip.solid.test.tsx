import { render } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { expect, onTestFinished, test, vi } from "vitest";
import { useHovercardScopedContext } from "../hovercard/hovercard-context.tsx";
import { TooltipAnchor } from "./tooltip-anchor.tsx";
import { TooltipArrow } from "./tooltip-arrow.tsx";
import {
  useTooltipContext,
  useTooltipProviderContext,
  useTooltipScopedContext,
} from "./tooltip-context.tsx";
import { TooltipProvider } from "./tooltip-provider.tsx";
import type { TooltipStore } from "./tooltip-store.ts";
import { createTooltipStore, useTooltipStore } from "./tooltip-store.ts";
import { Tooltip } from "./tooltip.tsx";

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

test("a lazy portaled tooltip opens on keyboard focus, stays on mouse exit and dismisses on Escape", async () => {
  let store!: TooltipStore;
  function Trigger() {
    store = useTooltipContext()!;
    return <TooltipAnchor>Help</TooltipAnchor>;
  }
  function Arrow() {
    expect(useTooltipScopedContext()).toBe(store);
    expect(useHovercardScopedContext()).toBe(store);
    expect(useTooltipProviderContext()).toBeUndefined();
    return <TooltipArrow />;
  }
  const root = mount(() => (
    <TooltipProvider animated={false}>
      <Trigger />
      <Tooltip>
        <Arrow />
        Details
      </Tooltip>
    </TooltipProvider>
  ));
  expect(store.getState().contentElement).toBeNull();
  const anchor = root.firstElementChild as HTMLElement;
  expect(anchor.tabIndex).toBe(0);
  anchor.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Tab", bubbles: true }),
  );
  anchor.focus();
  await settle();
  await settle();
  const tooltip = store.getState().contentElement!;
  expect(tooltip.getAttribute("role")).toBe("tooltip");
  expect(tooltip.hidden).toBe(false);
  expect(root.contains(tooltip)).toBe(false);
  expect(store.getState().arrowElement?.style.fontSize).toBe("16px");
  expect(document.activeElement).toBe(anchor);
  move(document.body, 600);
  await new Promise((resolve) => setTimeout(resolve, 10));
  expect(store.getState().open).toBe(true);
  anchor.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    }),
  );
  await settle();
  await settle();
  expect(store.getState().open).toBe(false);
  expect(store.getState().contentElement).toBe(tooltip);
  expect(tooltip.hidden).toBe(true);
});

test("moving between tooltips skips the delay and marks just the instant show", async () => {
  let first!: TooltipStore;
  let second!: TooltipStore;
  const root = mount(() => {
    first = createTooltipStore({ animated: false, showTimeout: 0 });
    second = useTooltipStore({ animated: false, showTimeout: 5000 });
    return (
      <>
        <TooltipAnchor id="first" store={first}>
          First
        </TooltipAnchor>
        <Tooltip store={first} portal={false}>
          One
        </Tooltip>
        <TooltipAnchor id="second" store={second}>
          Second
        </TooltipAnchor>
        <Tooltip store={second} portal={false}>
          Two
        </Tooltip>
      </>
    );
  });
  move(root.querySelector("#first")!, 10);
  await settle();
  expect(first.getState().open).toBe(true);
  expect(first.getState().contentElement?.hasAttribute("data-instant")).toBe(
    false,
  );
  move(root.querySelector("#second")!, 30);
  await settle();
  expect(second.getState().open).toBe(true);
  expect(first.getState().open).toBe(false);
  const node = second.getState().contentElement!;
  expect(node.hasAttribute("data-instant")).toBe(true);
  second.hide();
  await settle();
  expect(node.hasAttribute("data-instant")).toBe(false);
});

test("reactive label and skip timeout props follow the provider and preserve explicit labels", () => {
  const [id, setId] = createSignal("name");
  const [skip, setSkip] = createSignal(25);
  const [label, setLabel] = createSignal(false);
  let store!: TooltipStore;
  function Anchors() {
    store = useTooltipContext()!;
    return (
      <>
        <TooltipAnchor id="a" />
        <TooltipAnchor id="b" aria-label="Manual" />
      </>
    );
  }
  const root = mount(() => (
    <TooltipProvider
      type={label() ? "label" : "description"}
      skipTimeout={skip()}
    >
      <Anchors />
      <Tooltip id={id()} portal={false}>
        Name
      </Tooltip>
    </TooltipProvider>
  ));
  const a = root.querySelector("#a")!;
  expect(root.querySelector("#name")!.getAttribute("role")).toBe("tooltip");
  expect(a.getAttribute("aria-labelledby")).toBeNull();
  setLabel(true);
  setSkip(50);
  flush();
  expect(store.getState().skipTimeout).toBe(50);
  expect(a.getAttribute("aria-labelledby")).toBe("name");
  expect(root.querySelector("#b")!.getAttribute("aria-labelledby")).toBeNull();
  expect(root.querySelector("#name")!.getAttribute("role")).toBe("none");
  setId("renamed");
  flush();
  expect(a.getAttribute("aria-labelledby")).toBe("renamed");
});

test("prevented mouse and focus events suppress showing the tooltip", async () => {
  const prevent = vi.fn((event: Event) => event.preventDefault());
  let store!: TooltipStore;
  const root = mount(() => {
    store = createTooltipStore({ showTimeout: 0 });
    return (
      <TooltipAnchor
        store={store}
        onMouseMove={prevent}
        onFocusVisible={prevent}
      >
        Help
      </TooltipAnchor>
    );
  });
  const anchor = root.firstElementChild as HTMLElement;
  move(anchor, 100);
  expect(store.getState().open).toBe(false);
  anchor.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Tab", bubbles: true }),
  );
  anchor.focus();
  await settle();
  expect(prevent).toHaveBeenCalledTimes(2);
  expect(store.getState().open).toBe(false);
});

test("swapping the anchor and content store releases the old registration and pending show", async () => {
  const [next, setNext] = createSignal(false);
  let first!: TooltipStore;
  let second!: TooltipStore;
  const root = mount(() => {
    first = createTooltipStore({ showTimeout: 15 });
    second = createTooltipStore({ showTimeout: 0 });
    const store = () => (next() ? second : first);
    return (
      <>
        <TooltipAnchor
          store={store()}
          render={(props) => <div {...props} role="button" />}
        >
          Help
        </TooltipAnchor>
        <Tooltip store={store()} portal={false} id="details">
          Details
        </Tooltip>
      </>
    );
  });
  const trigger = root.querySelector("[role=button]")!;
  move(trigger, 45);
  setNext(true);
  flush();
  expect(first.getState().anchorElement).toBeNull();
  expect(first.getState().contentElement).toBeNull();
  expect(second.getState().anchorElement).toBe(trigger);
  move(trigger, 46);
  await new Promise((resolve) => setTimeout(resolve, 30));
  expect(first.getState().open).toBe(false);
  expect(second.getState().open).toBe(true);
  expect(second.getState().contentElement).toBe(root.querySelector("#details"));
});

test("Escape inside a tooltip restores focus without opening it again", async () => {
  let store!: TooltipStore;
  const setOpen = vi.fn();
  const root = mount(() => {
    store = createTooltipStore({ animated: false, showTimeout: 0, setOpen });
    return (
      <>
        <TooltipAnchor store={store}>Help</TooltipAnchor>
        <Tooltip store={store}>
          <button>Action</button>
        </Tooltip>
      </>
    );
  });
  const anchor = root.firstElementChild as HTMLElement;
  move(anchor, 125);
  await settle();
  const button = store.getState().contentElement!.querySelector("button")!;
  button.focus();
  button.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    }),
  );
  await settle();
  await settle();
  await settle();
  expect(document.activeElement).toBe(anchor);
  expect(store.getState().open).toBe(false);
  expect(setOpen.mock.calls).toEqual([[true], [false]]);
});

import { render } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { expect, onTestFinished, test, vi } from "vitest";
import { PopoverAnchor } from "./popover-anchor.tsx";
import { PopoverArrow } from "./popover-arrow.tsx";
import { usePopoverContext } from "./popover-context.tsx";
import { PopoverDescription } from "./popover-description.tsx";
import { PopoverDisclosureArrow } from "./popover-disclosure-arrow.tsx";
import { PopoverDisclosure } from "./popover-disclosure.tsx";
import { PopoverDismiss } from "./popover-dismiss.tsx";
import { PopoverHeading } from "./popover-heading.tsx";
import { PopoverProvider } from "./popover-provider.tsx";
import { createPopoverStore } from "./popover-store.ts";
import type { PopoverStore } from "./popover-store.ts";
import { Popover } from "./popover.tsx";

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

// Let the positioning pass and the queued initial focus finish.
async function settle() {
  flush();
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  flush();
}

test("a provider shares the disclosure, anchor, labels and dismiss action", async () => {
  let store!: PopoverStore;
  const [explicit, setExplicit] = createSignal(true);
  function Anchor() {
    store = usePopoverContext()!;
    return <>{explicit() && <PopoverAnchor id="anchor" />}</>;
  }
  const root = mount(() => (
    <PopoverProvider animated={false}>
      <Anchor />
      <PopoverDisclosure id="trigger">
        Open
        <PopoverDisclosureArrow />
      </PopoverDisclosure>
      <Popover unmountOnHide>
        <PopoverHeading>Heading</PopoverHeading>
        <PopoverDescription>Info</PopoverDescription>
        <PopoverDismiss>Close</PopoverDismiss>
      </Popover>
    </PopoverProvider>
  ));
  const trigger = root.querySelector<HTMLButtonElement>("#trigger")!;
  expect(store.getState().anchorElement).toBe(root.querySelector("#anchor"));
  expect(trigger.getAttribute("aria-haspopup")).toBe("dialog");
  expect(trigger.querySelector("polyline")?.getAttribute("points")).toBe(
    "4,6 8,10 12,6",
  );
  expect(root.querySelector("[role=dialog]")).toBeNull();
  setExplicit(false);
  flush();
  expect(store.getState().anchorElement).toBe(trigger);
  trigger.click();
  await settle();
  const panel = root.querySelector<HTMLElement>("[role=dialog]")!;
  expect(store.getState().contentElement).toBe(panel);
  expect(trigger.getAttribute("aria-controls")).toBe(panel.id);
  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  expect(panel.getAttribute("aria-labelledby")).toBe(
    panel.querySelector("h1")!.id,
  );
  expect(panel.getAttribute("aria-describedby")).toBe(
    panel.querySelector("p")!.id,
  );
  const dismiss = panel.querySelector("button")!;
  expect(document.activeElement).toBe(dismiss);
  dismiss.click();
  await settle();
  expect(store.getState().open).toBe(false);
  expect(store.getState().popoverElement).toBeNull();
  expect(panel.isConnected).toBe(false);
  expect(document.activeElement).toBe(trigger);
});

test("positions a virtual anchor, sizes the wrapper, and flips a ring arrow", async () => {
  let store!: PopoverStore;
  const [y, setY] = createSignal(100);
  const [padding, setPadding] = createSignal({ left: 12, right: 16 });
  const [placement, setPlacement] = createSignal<"bottom" | "right-start">(
    "bottom",
  );
  const root = mount(() => {
    store = createPopoverStore({
      defaultOpen: true,
      get placement() {
        return placement();
      },
    });
    return (
      <Popover
        store={store}
        wrapperProps={{ id: "wrapper" }}
        getAnchorRect={() => ({ x: 120, y: y(), width: 100, height: 10 })}
        fixed
        sameWidth
        fitViewport
        gutter={4}
        overflowPadding={padding()}
        autoFocusOnShow={false}
        style={{
          height: "40px",
          "z-index": 7,
          background: "white",
          "box-shadow": "0 0 0 2px rgb(1, 2, 3)",
        }}
      >
        <PopoverArrow size={20} />
      </Popover>
    );
  });
  await settle();
  const wrapper = root.querySelector<HTMLElement>("#wrapper")!;
  const arrow = store.getState().arrowElement!;
  expect(wrapper).toBe(store.getState().popoverElement);
  expect(wrapper.style.position).toBe("fixed");
  expect(wrapper.style.zIndex).toBe("7");
  expect(wrapper.style.width).toBe("100px");
  expect(wrapper.style.getPropertyValue("--popover-overflow-padding")).toBe(
    "16px",
  );
  expect(wrapper.style.getPropertyValue("--popover-anchor-width")).toBe(
    "100px",
  );
  expect(wrapper.style.maxHeight).toBe(
    wrapper.style.getPropertyValue("--popover-available-height"),
  );
  expect(wrapper.style.maxWidth).toBe(
    wrapper.style.getPropertyValue("--popover-available-width"),
  );
  expect(wrapper.getBoundingClientRect().y).toBeCloseTo(124);
  expect(arrow.style.bottom).toBe("100%");
  expect(arrow.style.stroke).toBe("rgb(1, 2, 3)");
  expect(arrow.style.strokeWidth).toBe("6");
  expect(arrow.querySelectorAll("path")).toHaveLength(2);
  setY(window.innerHeight - 10);
  setPadding({ left: 24, right: 10 });
  await settle();
  expect(store.getState().currentPlacement).toBe("top");
  expect(wrapper.style.getPropertyValue("--popover-overflow-padding")).toBe(
    "24px",
  );
  expect(arrow.style.top).toBe("100%");
  expect(arrow.style.bottom).toBe("");
  expect(arrow.querySelector("g")?.getAttribute("transform")).toBe(
    "rotate(180 15 15)",
  );
  setPlacement("right-start");
  await settle();
  expect(store.getState().placement).toBe("right-start");
  expect(store.getState().currentPlacement).toMatch(/^right/);
  expect(arrow.style.right).toBe("100%");
});

test("waits for custom positioning before focusing once per open", async () => {
  let store!: PopoverStore;
  let finish!: () => void;
  const wait = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const request = vi.fn(() => true);
  const root = mount(() => {
    store = createPopoverStore({ defaultOpen: true });
    return (
      <Popover
        store={store}
        autoFocusOnShow={request}
        updatePosition={async ({ updatePosition }) => {
          await updatePosition();
          await wait;
        }}
      >
        <input />
      </Popover>
    );
  });
  await settle();
  expect(store.getState().unstable_placing).toBe(true);
  expect(root.querySelector("[data-placing]")).toBe(
    store.getState().contentElement,
  );
  expect(request).not.toHaveBeenCalled();
  finish();
  await settle();
  expect(store.getState().unstable_placing).toBe(false);
  expect(document.activeElement).toBe(root.querySelector("input"));
  expect(request).toHaveBeenCalledTimes(1);
  store.render();
  await settle();
  expect(request).toHaveBeenCalledTimes(1);
});

test("a portaled popover hides when its anchor scrolls out of a clip", async () => {
  let store!: PopoverStore;
  const root = mount(() => {
    store = createPopoverStore({ defaultOpen: true });
    return (
      <>
        <div id="scroll" style={{ height: "60px", overflow: "auto" }}>
          <PopoverAnchor store={store} style={{ height: "20px" }}>
            Anchor
          </PopoverAnchor>
          <div style={{ height: "300px" }} />
        </div>
        <Popover
          portal
          store={store}
          hideWhenAnchorHidden
          autoFocusOnShow={false}
        >
          Panel
        </Popover>
      </>
    );
  });
  await settle();
  expect(store.getState().open).toBe(true);
  const panel = store.getState().contentElement!;
  expect(panel.isConnected).toBe(true);
  expect(root.contains(panel)).toBe(false);
  const scroller = root.querySelector("#scroll")!;
  scroller.scrollTop = 100;
  scroller.dispatchEvent(new Event("scroll"));
  await settle();
  expect(store.getState().open).toBe(false);
});

test("removing size constraints restores the wrapper's inline styles", async () => {
  const [constrain, setConstrain] = createSignal(true);
  const root = mount(() => (
    <PopoverProvider defaultOpen>
      <Popover
        wrapperProps={{
          id: "sized",
          style: { width: "68px", "max-height": "50px" },
        }}
        getAnchorRect={() => ({ x: 100, y: 100, width: 110, height: 10 })}
        sameWidth={constrain()}
        fitViewport={constrain()}
        autoFocusOnShow={false}
      >
        Content
      </Popover>
    </PopoverProvider>
  ));
  await settle();
  const wrapper = root.querySelector<HTMLElement>("#sized")!;
  expect(wrapper.style.width).toBe("110px");
  expect(wrapper.style.maxHeight).not.toBe("50px");
  setConstrain(false);
  await settle();
  expect(wrapper.style.width).toBe("68px");
  expect(wrapper.style.maxHeight).toBe("50px");
  expect(wrapper.style.maxWidth).toBe("");
});

test("a stale custom positioner cannot change a newer placement or release its waiters", async () => {
  let store!: PopoverStore;
  const [offset, setOffset] = createSignal(10);
  const passes: { release: () => void; update: () => Promise<void> }[] = [];
  mount(() => {
    store = createPopoverStore({ defaultOpen: true });
    return (
      <Popover
        store={store}
        autoFocusOnShow={false}
        gutter={offset()}
        getAnchorRect={() => ({ x: 100, y: 100, width: 50, height: 20 })}
        updatePosition={({ updatePosition }) =>
          new Promise<void>((resolve) => {
            passes.push({ release: resolve, update: updatePosition });
          })
        }
      >
        Content
      </Popover>
    );
  });
  const first = passes[0]!;
  setOffset(30);
  flush();
  const second = passes.at(-1)!;
  expect(second).not.toBe(first);
  await second.update();
  await first.update();
  first.release();
  await settle();
  expect(store.getState().unstable_placing).toBe(true);
  expect(
    store.getState().popoverElement?.getBoundingClientRect().y,
  ).toBeCloseTo(150);
  for (const pass of passes) pass.release();
  await settle();
  expect(store.getState().unstable_placing).toBe(false);
});

test("moving between stores and portals releases the previous wrapper and arrow", async () => {
  let first!: PopoverStore;
  let second!: PopoverStore;
  const [swap, setSwap] = createSignal(false);
  const [portal, setPortal] = createSignal(false);
  const root = mount(() => {
    first = createPopoverStore({ defaultOpen: true });
    second = createPopoverStore({ defaultOpen: true });
    return (
      <Popover
        store={swap() ? second : first}
        portal={portal()}
        autoFocusOnShow={false}
      >
        <PopoverArrow />
        Panel
      </Popover>
    );
  });
  await settle();
  const original = first.getState().popoverElement!;
  expect(root.contains(original)).toBe(true);
  expect(original.contains(first.getState().arrowElement)).toBe(true);
  setSwap(true);
  await settle();
  expect(first.getState().popoverElement).toBeNull();
  expect(first.getState().arrowElement).toBeNull();
  expect(first.getState().unstable_placing).toBe(false);
  const replacement = second.getState().popoverElement!;
  expect(replacement.contains(second.getState().arrowElement)).toBe(true);
  setPortal(true);
  await settle();
  const portaled = second.getState().popoverElement!;
  expect(replacement.isConnected).toBe(false);
  expect(root.contains(portaled)).toBe(false);
  expect(portaled.isConnected).toBe(true);
  expect(portaled.contains(second.getState().arrowElement)).toBe(true);
  expect(portaled.style.transform).toMatch(/^translate3d/);
  expect(second.getState().unstable_placing).toBe(false);
});

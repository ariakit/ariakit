import { render, Portal } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { expect, onTestFinished, test, vi } from "vitest";
import { HeadingLevel } from "../heading/heading-level.tsx";
import { DialogDescription } from "./dialog-description.tsx";
import { DialogDisclosure } from "./dialog-disclosure.tsx";
import { DialogDismiss } from "./dialog-dismiss.tsx";
import { DialogHeading } from "./dialog-heading.tsx";
import { DialogProvider } from "./dialog-provider.tsx";
import type { DialogStore } from "./dialog-store.ts";
import { createDialogStore } from "./dialog-store.ts";
import { Dialog } from "./dialog.tsx";

function mount(content: () => JSX.Element) {
  const root = document.createElement("div");
  document.body.appendChild(root);
  const dispose = render(content, root);
  onTestFinished(() => {
    dispose();
    root.remove();
    flush();
  });
  flush();
  return root;
}

async function settle() {
  flush();
  await Promise.resolve();
  flush();
}

function escape(target: Element) {
  target.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    }),
  );
}

function press(target: Element) {
  target.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
}

test("modal portal labels, inert state, scroll lock and focus follow visibility", async () => {
  const [heading, setHeading] = createSignal("title");
  const portal = { current: null as HTMLElement | null };
  const root = mount(() => (
    <HeadingLevel level={4}>
      <DialogProvider>
        <DialogDisclosure>Open</DialogDisclosure>
        <Dialog id="editor" portalRef={portal} style={{ "z-index": 30 }}>
          <DialogHeading id={heading()}>Editor</DialogHeading>
          <DialogDescription>Details</DialogDescription>
          <input />
          <DialogDismiss>Done</DialogDismiss>
        </Dialog>
      </DialogProvider>
    </HeadingLevel>
  ));
  const opener = root.querySelector("button")!;
  const dialog = document.getElementById("editor")!;
  expect(portal.current?.contains(dialog)).toBe(true);
  expect(root.contains(dialog)).toBe(false);
  expect(dialog.hidden).toBe(true);
  expect(opener.getAttribute("aria-haspopup")).toBe("dialog");
  expect(opener.getAttribute("aria-controls")).toBe(dialog.id);
  opener.focus();
  opener.click();
  await settle();
  expect(dialog.getAttribute("role")).toBe("dialog");
  expect(dialog.getAttribute("aria-labelledby")).toBe(
    dialog.querySelector("h1")!.id,
  );
  expect(dialog.getAttribute("aria-describedby")).toBe(
    dialog.querySelector("p")!.id,
  );
  setHeading("renamed");
  flush();
  expect(dialog.getAttribute("aria-labelledby")).toBe("renamed");
  expect(document.activeElement).toBe(dialog.querySelector("input"));
  expect(document.body.getAttribute("data-dialog-prevent-body-scroll")).toBe(
    "editor",
  );
  expect(
    portal.current!.querySelector<HTMLElement>("[data-backdrop]")!.style.zIndex,
  ).toBe("30");
  expect(
    portal.current!.querySelector("[data-dialog-hidden-dismiss]"),
  ).toBeNull();
  await expect.poll(() => root.inert).toBe(true);
  dialog.querySelector("button")!.click();
  await settle();
  expect(document.activeElement).toBe(opener);
  expect(root.inert).toBe(false);
  await expect.poll(() => dialog.hidden).toBe(true);
  expect(document.body.hasAttribute("data-dialog-prevent-body-scroll")).toBe(
    false,
  );
});

test("a canceled request leaves linked stores open and dispatches close only once", async () => {
  let store!: DialogStore;
  const close = vi.fn((event: Event) => {
    expect(event.target).toBe(store.getState().contentElement);
    expect(store.getState().open).toBe(true);
    store.hide();
    event.preventDefault();
  });
  const root = mount(() => {
    store = createDialogStore({ defaultOpen: true });
    return (
      <Dialog store={store} modal={false} onClose={close}>
        <DialogDismiss />
      </Dialog>
    );
  });
  await settle();
  root.querySelector("button")!.click();
  flush();
  expect(close).toHaveBeenCalledTimes(1);
  expect(store.getState().open).toBe(true);
  store.toggle();
  flush();
  expect(close).toHaveBeenCalledTimes(2);
  expect(store.getState().open).toBe(true);
});

test("Escape only closes the topmost nested portal and restores its opener", async () => {
  const outerClose = vi.fn();
  const innerClose = vi.fn();
  mount(() => (
    <DialogProvider defaultOpen>
      <Dialog id="outer" onClose={outerClose}>
        <DialogProvider>
          <DialogDisclosure>More</DialogDisclosure>
          <Dialog id="inner" unmountOnHide onClose={innerClose}>
            <DialogDismiss>Done</DialogDismiss>
          </Dialog>
        </DialogProvider>
      </Dialog>
    </DialogProvider>
  ));
  await settle();
  const outer = document.getElementById("outer")!;
  const opener = outer.querySelector("button")!;
  expect(document.activeElement).toBe(opener);
  opener.click();
  await settle();
  const inner = document.getElementById("inner")!;
  expect(document.activeElement).toBe(inner.querySelector("button"));
  expect(outer.inert).toBe(true);
  escape(document.activeElement!);
  await settle();
  expect(innerClose).toHaveBeenCalledTimes(1);
  expect(outerClose).not.toHaveBeenCalled();
  expect(outer.inert).toBe(false);
  expect(document.activeElement).toBe(opener);
  escape(opener);
  await settle();
  expect(outerClose).toHaveBeenCalledTimes(1);
});

test("persistent nodes and drags from inside are ignored before the first focus", async () => {
  const close = vi.fn();
  let persistent!: HTMLButtonElement;
  const root = mount(() => (
    <>
      <button
        ref={(node) => {
          persistent = node;
        }}
      >
        Persistent
      </button>
      <button>Outside</button>
      <DialogProvider defaultOpen>
        <Dialog
          modal={false}
          autoFocusOnShow={false}
          getPersistentElements={() => [persistent]}
          onClose={close}
        >
          <input />
        </Dialog>
      </DialogProvider>
    </>
  ));
  await settle();
  const outside = root.querySelectorAll("button")[1]!;
  press(persistent);
  root
    .querySelector("input")!
    .dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  outside.click();
  expect(close).not.toHaveBeenCalled();
  press(outside);
  expect(close).toHaveBeenCalledTimes(1);
});

test("a controlled dialog follows open without echo and restores explicit focus", async () => {
  const [open, setOpen] = createSignal(false);
  let first!: HTMLInputElement;
  let last!: HTMLButtonElement;
  const close = vi.fn(() => setOpen(false));
  const root = mount(() => (
    <>
      <button
        ref={(node) => {
          last = node;
        }}
      >
        Final
      </button>
      <Dialog
        open={open()}
        onClose={close}
        initialFocus={() => first}
        finalFocus={() => last}
        unmountOnHide
        portal={false}
      >
        <button>Other</button>
        <input
          ref={(node) => {
            first = node;
          }}
        />
      </Dialog>
    </>
  ));
  expect(root.querySelector("[data-dialog]")).toBeNull();
  setOpen(true);
  await settle();
  expect(document.activeElement).toBe(first);
  const dismiss = root.querySelector<HTMLButtonElement>(
    "[data-dialog-hidden-dismiss]",
  )!;
  dismiss.focus();
  dismiss.click();
  await settle();
  expect(close).toHaveBeenCalledTimes(1);
  expect(document.activeElement).toBe(last);
  await expect.poll(() => root.querySelector("[data-dialog]")).toBeNull();
  setOpen(true);
  await settle();
  setOpen(false);
  await settle();
  expect(close).toHaveBeenCalledTimes(1);
});

test("the backdrop keeps an unmounting dialog alive through its exit transition", async () => {
  let store!: DialogStore;
  const root = mount(() => {
    store = createDialogStore({ defaultOpen: true });
    return (
      <Dialog
        store={store}
        portal={false}
        unmountOnHide
        backdrop={(props) => <div {...props} class="shade" />}
      >
        <style>{".shade { transition: opacity 150ms; }"}</style>
        <DialogDismiss />
      </Dialog>
    );
  });
  const dialog = root.querySelector<HTMLElement>("[data-dialog]")!;
  await expect.poll(() => dialog.hasAttribute("data-enter")).toBe(true);
  store.hide();
  await settle();
  expect(dialog.isConnected).toBe(true);
  await expect
    .poll(() => dialog.hasAttribute("data-leave"), { interval: 10 })
    .toBe(true);
  expect(root.querySelector(".shade")).toBeTruthy();
  await expect.poll(() => dialog.isConnected).toBe(false);
  expect(root.querySelector(".shade")).toBeNull();
});

test("the hidden dismiss tracks changes to this dialog's own dismiss buttons", async () => {
  const [shown, setShown] = createSignal(false);
  const root = mount(() => (
    <DialogProvider defaultOpen>
      <Dialog portal={false}>
        <Dialog modal={false}>
          <DialogDismiss />
        </Dialog>
        {shown() && <DialogDismiss>Cancel</DialogDismiss>}
      </Dialog>
    </DialogProvider>
  ));
  const hidden = () => root.querySelector("[data-dialog-hidden-dismiss]");
  await expect.poll(hidden).toBeTruthy();
  setShown(true);
  await expect.poll(hidden).toBeNull();
  setShown(false);
  await expect.poll(hidden).toBeTruthy();
});

test("Escape respects child preventDefault and a reactive hideOnEscape option", async () => {
  const [allow, setAllow] = createSignal(false);
  const close = vi.fn();
  const root = mount(() => (
    <DialogProvider defaultOpen>
      <Dialog modal={false} hideOnEscape={allow()} onClose={close}>
        <button onKeyDown={(event) => event.preventDefault()}>Prevent</button>
        <button>Allow</button>
      </Dialog>
    </DialogProvider>
  ));
  await settle();
  const buttons = root.querySelectorAll("button");
  escape(buttons[1]!);
  setAllow(true);
  flush();
  escape(buttons[0]!);
  expect(close).not.toHaveBeenCalled();
  escape(buttons[1]!);
  expect(close).toHaveBeenCalledTimes(1);
});

test("a controlled store restores the opener on backdrop release after blur", async () => {
  const [open, setOpen] = createSignal(false);
  const root = mount(() => {
    const store = createDialogStore({
      get open() {
        return open();
      },
      setOpen,
    });
    return (
      <>
        <button onClick={() => setOpen(true)}>Open</button>
        <Dialog store={store} unmountOnHide>
          <input />
        </Dialog>
      </>
    );
  });
  const opener = root.querySelector("button")!;
  opener.focus();
  opener.click();
  await settle();
  const input = document.querySelector("input")!;
  expect(document.activeElement).toBe(input);
  const backdrop = document.querySelector<HTMLElement>("[data-backdrop]")!;
  backdrop.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  input.blur();
  expect(document.activeElement).toBe(document.body);
  expect(open()).toBe(true);
  backdrop.click();
  await settle();
  expect(open()).toBe(false);
  expect(document.activeElement).toBe(opener);
});

test("an outside focus leaves the newly focused control active", async () => {
  const root = mount(() => (
    <DialogProvider>
      <DialogDisclosure>Open</DialogDisclosure>
      <Dialog modal={false}>
        <input />
      </Dialog>
      <button>Outside</button>
    </DialogProvider>
  ));
  const opener = root.querySelector("button")!;
  const outside = root.querySelectorAll("button")[1]!;
  opener.focus();
  opener.click();
  await settle();
  expect(document.activeElement).toBe(root.querySelector("input"));
  outside.focus();
  await settle();
  expect(opener.getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).toBe(outside);
});

test("labels and modal behavior follow a replacement and a portal move", async () => {
  const [portal, setPortal] = createSignal(true);
  const [custom, setCustom] = createSignal(false);
  let store!: DialogStore;
  const root = mount(() => {
    store = createDialogStore({ defaultOpen: true });
    return (
      <Dialog
        store={store}
        portal={portal()}
        backdrop={false}
        render={
          custom() ? (props) => <div {...props} class="custom" /> : undefined
        }
      >
        <DialogHeading>Title</DialogHeading>
        <DialogDescription>Message</DialogDescription>
      </Dialog>
    );
  });
  await settle();
  const check = () => {
    const dialog = document.querySelector<HTMLElement>("[data-dialog]")!;
    expect(store.getState().contentElement).toBe(dialog);
    expect(dialog.getAttribute("aria-labelledby")).toBe(
      dialog.querySelector("h1")!.id,
    );
    expect(dialog.getAttribute("aria-describedby")).toBe(
      dialog.querySelector("p")!.id,
    );
  };
  check();
  setCustom(true);
  await settle();
  check();
  setPortal(false);
  await settle();
  expect(root.querySelector(".custom")).toBeTruthy();
  expect(root.inert).toBe(false);
  check();
  setPortal(true);
  await settle();
  expect(root.inert).toBe(true);
  check();
});

test("moving an earlier modal preserves the later dialog's focus and inert boundary", async () => {
  const [portal, setPortal] = createSignal(false);
  const [second, setSecond] = createSignal(false);
  mount(() => (
    <>
      <Dialog open portal={portal()} hideOnInteractOutside={false} id="first">
        <DialogDismiss>Done</DialogDismiss>
      </Dialog>
      {second() && (
        <Dialog open backdrop={false} id="later">
          <input />
        </Dialog>
      )}
    </>
  ));
  await settle();
  setSecond(true);
  await settle();
  const input = document.querySelector("input")!;
  expect(document.activeElement).toBe(input);
  setPortal(true);
  await settle();
  expect(input.closest("[inert]")).toBeNull();
  expect(document.activeElement).toBe(input);
  expect(document.querySelector("#first")!.closest("[inert]")).not.toBeNull();
  setPortal(false);
  await settle();
  expect(input.closest("[inert]")).toBeNull();
  expect(document.activeElement).toBe(input);
});

test("a new sibling in a framework portal stays interactive while the first moves", async () => {
  const [second, setSecond] = createSignal(false);
  const [portal, setPortal] = createSignal(true);
  const [first, setFirst] = createSignal(false);
  mount(() => (
    <>
      <button id="start" onClick={() => setFirst(true)}>
        Start
      </button>
      <Portal>
        <Dialog
          open={first()}
          portal={portal()}
          id="first"
          onClose={() => setFirst(false)}
        >
          <button>More</button>
        </Dialog>
        <Dialog
          open={second()}
          unmountOnHide
          id="second"
          onClose={() => setSecond(false)}
        >
          <input />
          <DialogDismiss />
        </Dialog>
      </Portal>
    </>
  ));
  const start = document.getElementById("start")!;
  start.focus();
  start.click();
  await settle();
  const more = document.querySelector<HTMLButtonElement>("#first button")!;
  more.focus();
  setSecond(true);

  await settle();
  const input = document.querySelector("input")!;
  expect(input).toBeTruthy();
  expect(input.closest("[inert]")).toBeNull();
  expect(document.activeElement).toBe(input);
  setPortal(false);
  await settle();
  expect(input.closest("[inert]")).toBeNull();
  expect(document.activeElement).toBe(input);
  expect(
    document.querySelector("[data-dialog-hidden-dismiss]")?.closest("[inert]"),
  ).toBeTruthy();
});

test("Escape bubbles from a framework portal once a child releases it", async () => {
  const close = vi.fn();
  let intercepted = true;
  mount(() => (
    <DialogProvider>
      <DialogDisclosure id="open">Open</DialogDisclosure>
      <Dialog modal={false} hideOnInteractOutside={false} onClose={close}>
        <Portal>
          <input
            onKeyDown={(event) => {
              if (intercepted) event.stopPropagation();
            }}
          />
        </Portal>
      </Dialog>
    </DialogProvider>
  ));
  document.getElementById("open")!.click();
  await settle();
  const input = document.querySelector("input")!;
  input.focus();
  escape(input);
  expect(close).not.toHaveBeenCalled();
  intercepted = false;
  escape(input);
  expect(close).toHaveBeenCalledTimes(1);
});

test("a capture listener on the dialog can stop Escape while still closing it", async () => {
  const close = vi.fn();
  const stop = vi.fn((event: KeyboardEvent) => event.stopPropagation());
  const onCapture = (node: HTMLDivElement) => {
    node.addEventListener("keydown", stop, true);
    return () => node.removeEventListener("keydown", stop, true);
  };
  const [open, setOpen] = createSignal(false);
  mount(() => (
    <DialogProvider open={open()} setOpen={setOpen}>
      <DialogDisclosure id="trigger">Open</DialogDisclosure>
      <Dialog
        render={(props) => <div {...props} />}
        onClose={close}
        ref={onCapture}
      >
        <input onKeyDown={(event) => event.stopPropagation()} />
      </Dialog>
    </DialogProvider>
  ));
  document.getElementById("trigger")!.click();
  await settle();
  escape(document.querySelector("input")!);
  expect(stop).toHaveBeenCalledTimes(1);
  expect(close).toHaveBeenCalledTimes(1);
});

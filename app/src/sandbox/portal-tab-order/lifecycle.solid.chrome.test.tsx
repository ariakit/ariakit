import { Portal, PortalContext, Role } from "@ariakit/solid";
import { usePortal } from "@ariakit/solid-components/portal/portal";
import { render } from "@solidjs/web";
import { createSignal } from "solid-js";
import { expect, onTestFinished, test } from "vitest";
import { flushFrames } from "#app/test-utils/browser.ts";

function setup() {
  const root = document.createElement("div");
  const host = document.createElement("div");
  document.body.append(root, host);
  onTestFinished(() => {
    root.remove();
    host.remove();
  });
  return { root, host };
}

test("nested portals follow the nearest portal context through a wrapper", async () => {
  const { root, host } = setup();
  const dispose = render(
    () => (
      <PortalContext value={host}>
        <Portal id="outer">
          <Portal portal={false}>
            <Portal id="inner">Nested content</Portal>
          </Portal>
        </Portal>
      </PortalContext>
    ),
    root,
  );
  onTestFinished(dispose);
  await expect.poll(() => host.textContent).toBe("Nested content");
  const outer = document.getElementById("portal/outer");
  expect(outer?.parentElement).toBe(host);
  expect(document.getElementById("portal/inner")?.parentElement).toBe(outer);
});

test("disabling tab order management restores an existing container's controls", async () => {
  const { root, host } = setup();
  const [preserve, setPreserve] = createSignal(true);
  const button = document.createElement("button");
  host.append(button);
  const dispose = render(() => {
    const props = usePortal({
      portalElement: host,
      get preserveTabOrder() {
        return preserve();
      },
    });
    return (
      <>
        <button>Outside</button>
        <Role {...props}>Inside</Role>
      </>
    );
  }, root);
  onTestFinished(dispose);
  await expect.poll(() => host.textContent).toBe("Inside");
  button.focus();
  root.querySelector("button")?.focus();
  await flushFrames();
  expect(button.tabIndex).toBe(-1);

  setPreserve(false);
  await flushFrames();
  expect(button.tabIndex).toBe(0);
  expect(button.hasAttribute("data-tabindex")).toBe(false);
  expect(host.querySelector("[data-focus-trap]")).toBeNull();
  button.focus();
  root.querySelector("button")?.focus();
  await flushFrames();
  expect(button.tabIndex).toBe(0);
});

test("changing the ref keeps the same portal node and detaches on unmount", async () => {
  const { root } = setup();
  const [useCallback, setUseCallback] = createSignal(false);
  const ref = { current: null as HTMLElement | null };
  let attached: HTMLElement | null = null;
  let connectedDuringCleanup = false;
  const callback = (node: HTMLElement | null) => {
    attached = node;
    return () => {
      connectedDuringCleanup = !!node?.isConnected;
    };
  };
  const dispose = render(
    () => <Portal portalRef={useCallback() ? callback : ref}>Content</Portal>,
    root,
  );
  try {
    await expect.poll(() => ref.current?.textContent).toBe("Content");
    const node = ref.current;
    setUseCallback(true);
    await expect.poll(() => attached).toBe(node);
    expect(ref.current).toBeNull();
  } finally {
    dispose();
  }
  expect(connectedDuringCleanup).toBe(true);
  expect(document.body.contains(attached)).toBe(false);
});

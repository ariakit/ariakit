import { render } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { createSignal, flush, merge, omit } from "solid-js";
import { expect, onTestFinished, test, vi } from "vitest";
import { Role } from "../role/role.tsx";
import {
  DisclosureContent,
  useDisclosureContent,
} from "./disclosure-content.tsx";
import {
  useDisclosureContext,
  useDisclosureProviderContext,
  useDisclosureScopedContext,
} from "./disclosure-context.tsx";
import { DisclosureProvider } from "./disclosure-provider.tsx";
import { createDisclosureStore } from "./disclosure-store.ts";
import type { DisclosureStore } from "./disclosure-store.ts";
import { Disclosure, useDisclosure } from "./disclosure.tsx";

function mount(content: () => JSX.Element) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const dispose = render(content, container);
  onTestFinished(() => {
    dispose();
    container.remove();
  });
  flush();
  return container;
}

test("a controlled provider can reject a toggle without echoing prop changes", () => {
  const [open, setOpen] = createSignal(false);
  const request = vi.fn();
  const root = mount(() => (
    <DisclosureProvider open={open()} setOpen={request} animated={false}>
      <Disclosure>Toggle</Disclosure>
      <DisclosureContent>Panel</DisclosureContent>
    </DisclosureProvider>
  ));
  const button = root.querySelector("button")!;
  const panel = root.querySelector("div")!;
  expect(button.getAttribute("aria-controls")).toBe(panel.id);
  expect(panel.id).toBeTruthy();
  button.click();
  flush();
  expect(request.mock.calls).toEqual([[true]]);
  expect(panel.hidden).toBe(true);
  expect(button.getAttribute("aria-expanded")).toBe("false");
  setOpen(true);
  flush();
  expect(request).toHaveBeenCalledTimes(1);
  expect(panel.hidden).toBe(false);
  expect(button.getAttribute("aria-expanded")).toBe("true");
});

test("only the active trigger is expanded and ownership follows its removal", () => {
  let store!: DisclosureStore;
  const [visible, setVisible] = createSignal(true);
  const [second, setSecond] = createSignal(true);
  const ref = vi.fn();
  const root = mount(() => {
    store = createDisclosureStore();
    return (
      <div>
        {visible() && (
          <>
            <Disclosure store={store}>First</Disclosure>
            {second() && (
              <Disclosure store={store} ref={ref}>
                Second
              </Disclosure>
            )}
            <DisclosureContent store={store} id="panel">
              Panel
            </DisclosureContent>
          </>
        )}
      </div>
    );
  });
  const first = root.querySelectorAll("button")[0]!;
  const other = root.querySelectorAll("button")[1]!;
  expect(store.getState().disclosureElement).toBe(first);
  expect(store.getState().contentElement).toBe(root.querySelector("#panel"));
  other.click();
  flush();
  expect(first.getAttribute("aria-expanded")).toBe("false");
  expect(other.getAttribute("aria-expanded")).toBe("true");
  expect(store.getState().disclosureElement).toBe(other);
  setSecond(false);
  flush();
  expect(ref.mock.calls).toEqual([[other]]);
  expect(store.getState().disclosureElement).toBe(first);
  expect(first.getAttribute("aria-expanded")).toBe("true");
  setVisible(false);
  flush();
  expect(store.getState().disclosureElement).toBeNull();
  expect(store.getState().contentElement).toBeNull();
});

test("composed disclosures defer to the first toggle handler", () => {
  const onClick = vi.fn();
  const toggle = vi.fn(() => true);
  const root = mount(() => {
    const store = createDisclosureStore();
    const first = useDisclosure({ store, onClick, toggleOnClick: toggle });
    const second = useDisclosure(merge(omit(first, "disabled"), { store }));
    return <button {...second}>Toggle</button>;
  });
  const button = root.querySelector("button")!;
  button.click();
  flush();
  expect(button.getAttribute("aria-expanded")).toBe("true");
  toggle.mockReturnValue(false);
  button.click();
  flush();
  expect(button.getAttribute("aria-expanded")).toBe("true");
  expect(onClick).toHaveBeenCalledTimes(2);
  expect(toggle).toHaveBeenCalledTimes(2);
});

test("respects click cancellation and toggleOnClick", () => {
  const [cancel, setCancel] = createSignal(true);
  const toggle = vi.fn(() => false);
  const root = mount(() => (
    <DisclosureProvider>
      <Disclosure
        onClick={(event) => {
          if (cancel()) event.preventDefault();
        }}
        toggleOnClick={toggle}
      >
        Toggle
      </Disclosure>
    </DisclosureProvider>
  ));
  const button = root.querySelector("button")!;
  button.click();
  flush();
  expect(toggle).not.toHaveBeenCalled();
  setCancel(false);
  flush();
  button.click();
  flush();
  expect(toggle).toHaveBeenCalledTimes(1);
  expect(button.getAttribute("aria-expanded")).toBe("false");
  toggle.mockReturnValue(true);
  button.click();
  flush();
  expect(button.getAttribute("aria-expanded")).toBe("true");
});

test("scopes the store inside the panel and lets a nested provider supply a new store", () => {
  let outer!: DisclosureStore;
  let inner!: DisclosureStore;
  function Panel() {
    outer = useDisclosureContext()!;
    expect(useDisclosureScopedContext(true)).toBe(outer);
    expect(useDisclosureProviderContext()).toBeUndefined();
    return (
      <DisclosureProvider>
        <Child />
      </DisclosureProvider>
    );
  }
  function Child() {
    inner = useDisclosureProviderContext()!;
    expect(useDisclosureScopedContext()).toBe(outer);
    return <Disclosure>Child</Disclosure>;
  }
  mount(() => (
    <DisclosureProvider defaultOpen>
      <DisclosureContent>
        <Panel />
      </DisclosureContent>
    </DisclosureProvider>
  ));
  expect(outer.getState().open).toBe(true);
  expect(inner.getState().open).toBe(false);
});

test("moves the trigger and panel to a different store and tracks the panel id", () => {
  let first!: DisclosureStore;
  let second!: DisclosureStore;
  const [switched, setSwitched] = createSignal(false);
  const [id, setId] = createSignal("first");
  function Panel() {
    const scope = useDisclosureContext();
    return <span>{scope === first ? "First" : "Second"}</span>;
  }
  const root = mount(() => {
    first = createDisclosureStore();
    second = createDisclosureStore({ defaultOpen: true });
    const store = () => (switched() ? second : first);
    return (
      <>
        <Disclosure store={store()}>Toggle</Disclosure>
        <DisclosureContent store={store()} id={id()}>
          <Panel />
        </DisclosureContent>
      </>
    );
  });
  const button = root.querySelector("button")!;
  expect(root.querySelector("span")?.textContent).toBe("First");
  setSwitched(true);
  flush();
  expect(first.getState().disclosureElement).toBeNull();
  expect(first.getState().contentElement).toBeNull();
  expect(second.getState().disclosureElement).toBe(button);
  expect(second.getState().contentElement).toBe(root.querySelector("div"));
  expect(button.getAttribute("aria-expanded")).toBe("true");
  expect(root.querySelector("span")?.textContent).toBe("Second");
  setId("second");
  flush();
  expect(button.getAttribute("aria-controls")).toBe("second");
});

test("unmounting releases aria-controls and reports mounted changes", () => {
  const setMounted = vi.fn();
  const root = mount(() => (
    <DisclosureProvider setMounted={setMounted} animated={false}>
      <Disclosure>Toggle</Disclosure>
      <DisclosureContent unmountOnHide>Panel</DisclosureContent>
    </DisclosureProvider>
  ));
  const button = root.querySelector("button")!;
  expect(button.hasAttribute("aria-controls")).toBe(false);
  button.click();
  flush();
  expect(button.getAttribute("aria-controls")).toBe(
    root.querySelector("div")!.id,
  );
  button.click();
  flush();
  expect(root.querySelector("div")).toBeNull();
  expect(button.hasAttribute("aria-controls")).toBe(false);
  expect(setMounted.mock.calls).toEqual([[true], [false]]);
});

test("lets a newly mounted panel paint before applying its enter styles", async () => {
  const root = mount(() => (
    <DisclosureProvider>
      <Disclosure>Toggle</Disclosure>
      <DisclosureContent unmountOnHide style={{ transition: "opacity 100ms" }}>
        Panel
      </DisclosureContent>
    </DisclosureProvider>
  ));
  root.querySelector("button")!.click();
  flush();
  const panel = root.querySelector("div")!;
  expect(panel.hasAttribute("data-enter")).toBe(false);
  await expect.poll(() => panel.hasAttribute("data-enter")).toBe(true);
});

test("a disclosure link follows state and hide requests without sharing elements", () => {
  let first!: DisclosureStore;
  let second!: DisclosureStore;
  let store!: DisclosureStore;
  const [switched, setSwitched] = createSignal(false);
  const root = mount(() => {
    first = createDisclosureStore();
    second = createDisclosureStore({ defaultOpen: true });
    store = createDisclosureStore({
      get disclosure() {
        return switched() ? second : first;
      },
    });
    return <Disclosure store={store}>Toggle</Disclosure>;
  });
  const button = root.querySelector("button")!;
  const stale = vi.fn();
  first.unstable_onHideRequest(stale);
  setSwitched(true);
  flush();
  expect(store.disclosure).toBe(second);
  expect(button.getAttribute("aria-expanded")).toBe("true");
  expect(second.getState().disclosureElement).toBeNull();
  const cancel = vi.fn();
  const unregister = second.unstable_onHideRequest(cancel);
  store.toggle();
  expect(cancel).toHaveBeenCalledTimes(1);
  expect(second.getState().open).toBe(true);
  unregister();
  store.hide();
  expect(stale).not.toHaveBeenCalled();
  expect(second.getState().open).toBe(false);
  first.show();
  expect(store.getState().open).toBe(false);
  second.show();
  expect(store.getState().open).toBe(true);
});

test("hide handlers registered on a store move with its parent", () => {
  let first!: DisclosureStore;
  let second!: DisclosureStore;
  let store!: DisclosureStore;
  const [switched, setSwitched] = createSignal(false);
  mount(() => {
    first = createDisclosureStore({ defaultOpen: true });
    second = createDisclosureStore({ defaultOpen: true });
    store = createDisclosureStore({
      get store() {
        return switched() ? second : first;
      },
    });
    return <Disclosure store={store}>Toggle</Disclosure>;
  });
  const cancel = vi.fn();
  const unregister = store.unstable_onHideRequest(cancel);
  first.hide();
  expect(first.getState().open).toBe(true);
  setSwitched(true);
  flush();
  first.hide();
  expect(first.getState().open).toBe(false);
  expect(store.getState().open).toBe(true);
  second.hide();
  expect(second.getState().open).toBe(true);
  expect(cancel).toHaveBeenCalledTimes(2);
  unregister();
  store.setOpen(false);
  expect(second.getState().open).toBe(false);
});

test("a provider switches both links together without forwarding a request twice", () => {
  let first!: DisclosureStore;
  let second!: DisclosureStore;
  const [switched, setSwitched] = createSignal(false);
  const root = mount(() => {
    first = createDisclosureStore();
    second = createDisclosureStore({ defaultOpen: true });
    const parent = () => (switched() ? second : first);
    return (
      <DisclosureProvider store={parent()} disclosure={parent()}>
        <Disclosure>Toggle</Disclosure>
      </DisclosureProvider>
    );
  });
  const button = root.querySelector("button")!;
  const stale = vi.fn();
  first.unstable_onHideRequest(stale);
  setSwitched(true);
  flush();
  expect(first.getState().open).toBe(false);
  expect(button.getAttribute("aria-expanded")).toBe("true");
  const allow = vi.fn((hide: () => void) => hide());
  second.unstable_onHideRequest(allow);
  button.click();
  flush();
  expect(stale).not.toHaveBeenCalled();
  expect(allow).toHaveBeenCalledTimes(1);
  expect(second.getState().open).toBe(false);
});

test("a provider follows its linked store and releases the previous one", () => {
  let first!: DisclosureStore;
  let second!: DisclosureStore;
  const [switched, setSwitched] = createSignal(false);
  const root = mount(() => {
    first = createDisclosureStore();
    second = createDisclosureStore({ defaultOpen: true });
    return (
      <DisclosureProvider store={switched() ? second : first}>
        <Disclosure>Toggle</Disclosure>
        <DisclosureContent>Panel</DisclosureContent>
      </DisclosureProvider>
    );
  });
  const button = root.querySelector("button")!;
  const panel = root.querySelector("div")!;
  expect(first.getState().disclosureElement).toBe(button);
  setSwitched(true);
  flush();
  expect(root.querySelector("button")).toBe(button);
  expect(second.getState().contentElement).toBe(panel);
  expect(first.getState().disclosureElement).toBeNull();
  expect(first.getState().contentElement).toBeNull();
  expect(second.getState().disclosureElement).toBe(button);
  expect(button.getAttribute("aria-expanded")).toBe("true");
  const cancel = vi.fn();
  const unregister = second.unstable_onHideRequest(cancel);
  button.click();
  flush();
  expect(cancel).toHaveBeenCalledTimes(1);
  expect(second.getState().open).toBe(true);
  unregister();
  button.click();
  flush();
  expect(second.getState().open).toBe(false);
});

test("unmounting a rendered Role releases its registration while the prop hooks survive", () => {
  const [trigger, setTrigger] = createSignal(true);
  const [panel, setPanel] = createSignal(true);
  let store!: DisclosureStore;
  const root = mount(() => {
    store = createDisclosureStore();
    const button = useDisclosure({ store });
    const content = useDisclosureContent({ store });
    return (
      <>
        {trigger() && <Role.button {...button}>Toggle</Role.button>}
        {panel() && <Role {...content}>Panel</Role>}
      </>
    );
  });
  const button = root.querySelector("button")!;
  expect(store.getState().disclosureElement).toBe(button);
  expect(button.getAttribute("aria-controls")).toBe(
    store.getState().contentElement?.id,
  );
  setPanel(false);
  flush();
  expect(store.getState().contentElement).toBeNull();
  expect(button.hasAttribute("aria-controls")).toBe(false);
  setPanel(true);
  flush();
  expect(store.getState().contentElement).toBe(root.querySelector("div"));
  setTrigger(false);
  flush();
  expect(store.getState().disclosureElement).toBeNull();
});

test("a nested link follows a parent's reactive disclosure without relinking its content", () => {
  const [second, setSecond] = createSignal(false);
  let first!: DisclosureStore;
  let next!: DisclosureStore;
  let child!: DisclosureStore;
  const root = mount(() => {
    first = createDisclosureStore({ animated: false });
    next = createDisclosureStore({ animated: false });
    const props = merge(() => ({ disclosure: second() ? next : first }));
    const parent = createDisclosureStore(props);
    child = createDisclosureStore({
      get store() {
        return parent;
      },
    });
    return <DisclosureContent store={child}>Panel</DisclosureContent>;
  });
  const panel = root.querySelector("div")!;
  first.show();
  flush();
  expect(panel.hidden).toBe(false);
  setSecond(true);
  flush();
  expect(panel.hidden).toBe(true);
  expect(child.getState().contentElement).toBe(panel);
  next.show();
  flush();
  expect(panel.hidden).toBe(false);
});

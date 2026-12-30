import { render } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { expect, onTestFinished, test, vi } from "vitest";
import { MenuButtonArrow } from "./menu-button-arrow.tsx";
import { MenuButton } from "./menu-button.tsx";
import { useMenuContext } from "./menu-context.tsx";
import { MenuDescription } from "./menu-description.tsx";
import { MenuHeading } from "./menu-heading.tsx";
import { MenuItemCheck } from "./menu-item-check.tsx";
import { MenuItemCheckbox } from "./menu-item-checkbox.tsx";
import { MenuItemRadio } from "./menu-item-radio.tsx";
import { MenuItem } from "./menu-item.tsx";
import { MenuList } from "./menu-list.tsx";
import { MenuProvider } from "./menu-provider.tsx";
import { createMenuStore } from "./menu-store.ts";
import type { MenuStore } from "./menu-store.ts";
import { Menu } from "./menu.tsx";

function mount(content: () => JSX.Element) {
  const root = document.createElement("div");
  document.body.appendChild(root);
  const dispose = render(content, root);
  onTestFinished(() => {
    dispose();
    root.remove();
  });
  flush();
  return (selector: string) => root.querySelector<HTMLElement>(selector)!;
}

function press(node: Element, key: string) {
  node.dispatchEvent(
    new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
  );
  flush();
}

async function settle() {
  flush();
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  flush();
}

test("keyboard opening, typeahead, dismissal and focus restoration", async () => {
  const get = mount(() => (
    <MenuProvider animated={false}>
      <MenuButton id="file">
        File
        <MenuButtonArrow />
      </MenuButton>
      <Menu unmountOnHide>
        <MenuItem id="new">New</MenuItem>
        <MenuItem id="open">Open</MenuItem>
        <MenuItem disabled>Disabled</MenuItem>
      </Menu>
    </MenuProvider>
  ));
  const trigger = get("#file");
  expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
  expect(get("polyline").getAttribute("points")).toBe("4,6 8,10 12,6");
  expect(get("[role=menu]")).toBeNull();
  trigger.focus();
  press(trigger, "ArrowUp");
  await settle();
  const panel = get("[role=menu]");
  expect(panel.getAttribute("aria-labelledby")).toBe("file");
  expect(trigger.getAttribute("aria-controls")).toBe(panel.id);
  expect(document.activeElement).toBe(get("#open"));
  press(get("#open"), "n");
  await settle();
  expect(document.activeElement).toBe(get("#new"));
  get("#new").click();
  await settle();
  expect(panel.isConnected).toBe(false);
  expect(document.activeElement).toBe(trigger);
});

test("actual list visibility controls registration, and a changed id relabels the list", async () => {
  let store!: MenuStore;
  const [visible, setVisible] = createSignal(false);
  const [id, setId] = createSignal("before");
  const get = mount(() => {
    store = createMenuStore();
    return (
      <>
        <MenuButton store={store} id={id()} />
        <MenuList store={store} alwaysVisible={visible()}>
          <MenuItem>One</MenuItem>
          <MenuItemRadio name="view" value="grid">
            Grid
          </MenuItemRadio>
        </MenuList>
      </>
    );
  });
  expect(store.getState().items).toHaveLength(0);
  setVisible(true);
  setId("after");
  await settle();
  expect(get("[role=menu]").getAttribute("aria-labelledby")).toBe("after");
  expect(store.getState().items).toHaveLength(2);
  setVisible(false);
  await settle();
  expect(store.getState().items).toHaveLength(0);
});

test("menu choices update checks and values, preserve canceled changes, and stay open", async () => {
  let store!: MenuStore;
  const change = vi.fn((event: Event) => event.preventDefault());
  const get = mount(() => {
    store = createMenuStore({ defaultOpen: true });
    return (
      <Menu store={store}>
        <MenuHeading id="heading">Preferences</MenuHeading>
        <MenuDescription id="description">Choose a view</MenuDescription>
        <MenuItemCheckbox id="cancel" name="cancel" onChange={change}>
          Cancel
        </MenuItemCheckbox>
        <MenuItemCheckbox id="check" name="tags" value="red">
          <MenuItemCheck>Yes</MenuItemCheck>
        </MenuItemCheckbox>
        <MenuItemRadio id="a" name="view" value="a" defaultChecked>
          <MenuItemCheck>A</MenuItemCheck>
        </MenuItemRadio>
        <MenuItemRadio id="b" name="view" value="b">
          <MenuItemCheck>B</MenuItemCheck>
        </MenuItemRadio>
      </Menu>
    );
  });
  await settle();
  const panel = get("[role=menu]");
  expect(panel.getAttribute("aria-labelledby")).toBe("heading");
  expect(panel.getAttribute("aria-describedby")).toBe("description");
  expect(get("#a").textContent).toBe("A");
  get("#cancel").click();
  get("#check").click();
  get("#b").click();
  flush();
  expect(change).toHaveBeenCalledTimes(1);
  expect(store.getState().values).toEqual({
    cancel: false,
    tags: ["red"],
    view: "b",
  });
  expect(get("#a").textContent).toBe("");
  expect(get("#b").textContent).toBe("B");
  expect(get("#check").textContent).toBe("Yes");
  expect(get("#check").getAttribute("aria-checked")).toBe("true");
  expect(store.getState().open).toBe(true);
});

test("a nested provider registers its button in the parent and Escape closes both", async () => {
  let parent!: MenuStore;
  let child!: MenuStore;
  function Submenu() {
    child = useMenuContext()!;
    return (
      <>
        <MenuItem render={(props) => <MenuButton<"div"> {...props} />}>
          More
        </MenuItem>
        <Menu>
          <MenuItem id="inside">Inside</MenuItem>
        </Menu>
      </>
    );
  }
  const get = mount(() => {
    parent = createMenuStore({ animated: false });
    return (
      <>
        <MenuButton store={parent} id="main">
          Main
        </MenuButton>
        <Menu store={parent}>
          <MenuProvider animated={false}>
            <Submenu />
          </MenuProvider>
        </Menu>
      </>
    );
  });
  get("#main").click();
  await settle();
  expect(child.parent).toBe(parent);
  const trigger = get("[role=menuitem]");
  expect(trigger.localName).toBe("div");
  expect(parent.getState().items[0]?.element).toBe(trigger);
  press(trigger, "ArrowRight");
  await settle();
  expect(document.activeElement).toBe(get("#inside"));
  press(get("#inside"), "Escape");
  await settle();
  expect(child.getState().open).toBe(false);
  expect(parent.getState().open).toBe(false);
});

test("moving an open popup out of a portal preserves the trigger and its label", async () => {
  const [portal, setPortal] = createSignal(true);
  let store!: MenuStore;
  const get = mount(() => {
    store = createMenuStore();
    return (
      <>
        <MenuButton store={store} id="extras">
          Extras
        </MenuButton>
        <Menu store={store} portal={portal()} hideOnInteractOutside={false}>
          <MenuItem>Ice</MenuItem>
        </Menu>
        <input />
      </>
    );
  });
  const button = get("#extras");
  button.click();
  await settle();
  expect(store.getState().contentElement?.getAttribute("aria-labelledby")).toBe(
    "extras",
  );
  get("input").focus();
  setPortal(false);
  await settle();
  const menu = get("[role=menu]");
  expect(store.getState().disclosureElement).toBe(button);
  expect(store.getState().contentElement === menu).toBe(true);
  expect(button.getAttribute("aria-controls")).toBe(menu.id);
  expect(menu.getAttribute("aria-labelledby")).toBe("extras");
});

test("the provider replaces its store link without retaining the old menu", async () => {
  let first!: MenuStore;
  let second!: MenuStore;
  const [useSecond, setUseSecond] = createSignal(false);
  const get = mount(() => {
    first = createMenuStore();
    second = createMenuStore({ defaultOpen: true });
    return (
      <MenuProvider store={useSecond() ? second : first}>
        <MenuButton>Options</MenuButton>
        <MenuList>
          <MenuItem>Item</MenuItem>
        </MenuList>
      </MenuProvider>
    );
  });
  await settle();
  expect(first.getState().disclosureElement === get("button")).toBe(true);
  setUseSecond(true);
  await settle();
  expect(first.getState().disclosureElement).toBeNull();
  expect(second.getState().disclosureElement === get("button")).toBe(true);
  expect(second.getState().contentElement === get("[role=menu]")).toBe(true);
  get("[role=menuitem]").click();
  await settle();
  expect(second.getState().open).toBe(false);
});

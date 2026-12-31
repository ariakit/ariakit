import * as Ariakit from "@ariakit/solid";
import { useMenu } from "@ariakit/solid-components/menu/menu";
import { createMemo, createSignal } from "solid-js";

interface MenuProps {
  store: Ariakit.MenuStore;
}

function InstrumentedMenu({ store }: MenuProps) {
  const [renders, setRenders] = createSignal(0, { ownedWrite: true });
  const props = useMenu({
    store,
    hideOnInteractOutside: false,
    render(attrs) {
      setRenders((count) => count + 1);
      return <div {...attrs} />;
    },
  });

  return (
    <>
      <Ariakit.Role {...props}>
        <Ariakit.MenuItem>Edit</Ariakit.MenuItem>
        <Ariakit.MenuItem>Share</Ariakit.MenuItem>
        <Ariakit.MenuItem>Delete</Ariakit.MenuItem>
      </Ariakit.Role>
      <output aria-label="Menu renders">{renders()}</output>
    </>
  );
}

function RenderedItemsRenders({ store }: MenuProps) {
  const renderedItems = Ariakit.useStoreState(store, "renderedItems");
  let count = 0;
  const renders = createMemo(() => {
    renderedItems();
    return ++count;
  });
  return <output aria-label="Rendered items renders">{renders()}</output>;
}

export default function Example() {
  const menu = Ariakit.createMenuStore();

  return (
    <div>
      <Ariakit.MenuButton store={menu}>Actions</Ariakit.MenuButton>
      <InstrumentedMenu store={menu} />
      <RenderedItemsRenders store={menu} />
      <Ariakit.Button
        onClick={() => {
          menu.setState("renderedItems", (items) => [...items]);
        }}
      >
        Refresh rendered items
      </Ariakit.Button>
    </div>
  );
}

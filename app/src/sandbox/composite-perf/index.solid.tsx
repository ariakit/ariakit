import * as Ariakit from "@ariakit/solid";
import { createSignal, For, untrack } from "solid-js";
import "./style.css";

const itemCount = 400;
const items = Array.from(
  { length: itemCount },
  (_, index) => `Item ${index + 1}`,
);

interface ControlledItem {
  id: string;
  label: string;
  rev?: number;
}

const controlledItems: ControlledItem[] = Array.from(
  { length: itemCount },
  (_, index) => {
    const number = index + 1;
    return { id: `item-${number}`, label: `Item ${number}` };
  },
);

function CompositeFixture() {
  return (
    <Ariakit.CompositeProvider orientation="horizontal">
      <Ariakit.Composite aria-label="Composite items" class="composite">
        {items.map((item) => (
          <Ariakit.CompositeItem class="item">{item}</Ariakit.CompositeItem>
        ))}
      </Ariakit.Composite>
    </Ariakit.CompositeProvider>
  );
}

const rows = Array.from({ length: itemCount / 10 }, (_, index) =>
  items.slice(index * 10, index * 10 + 10),
);

function GridFixture() {
  return (
    <Ariakit.CompositeProvider>
      <Ariakit.Composite role="grid" aria-label="Composite grid">
        {rows.map((row, index) => (
          <Ariakit.CompositeRow
            role="row"
            aria-setsize={itemCount}
            aria-posinset={index * 10 + 1}
            class="row"
          >
            {row.map((item) => (
              <Ariakit.CompositeItem role="gridcell" class="item">
                {item}
              </Ariakit.CompositeItem>
            ))}
          </Ariakit.CompositeRow>
        ))}
      </Ariakit.Composite>
    </Ariakit.CompositeProvider>
  );
}

function ScrollableCompositeFixture() {
  return (
    <Ariakit.CompositeProvider orientation="vertical">
      <Ariakit.Composite
        aria-label="Scrollable composite items"
        role="listbox"
        class="scrollable"
      >
        {items.map((item) => (
          <Ariakit.CompositeItem role="option" class="item">
            {item}
          </Ariakit.CompositeItem>
        ))}
      </Ariakit.Composite>
    </Ariakit.CompositeProvider>
  );
}

function ControlledCompositeFixture() {
  const [items, setItems] = createSignal(controlledItems);
  const [updates, setUpdates] = createSignal(0);
  const composite = Ariakit.createCompositeStore({
    get items() {
      return items();
    },
    setItems,
    orientation: "horizontal",
  });

  const updateItems = () => {
    const rev = updates() + 1;
    setItems((items) => items.map((item) => ({ ...item, rev })));
    setUpdates(rev);
  };

  return (
    <>
      <Ariakit.Button class="button" onClick={updateItems}>
        Update items
      </Ariakit.Button>
      <output aria-label="Updates">{updates()}</output>
      <Ariakit.Composite
        store={composite}
        aria-label="Controlled composite items"
        class="composite"
      >
        <For each={items()} keyed={(item) => item.id}>
          {(item) => {
            // The key is stable for this row. Reading it reactively would
            // register the item again when registration updates the array.
            const id = untrack(() => item().id);

            return (
              <Ariakit.CompositeItem id={id} class="item">
                {item().label}
              </Ariakit.CompositeItem>
            );
          }}
        </For>
      </Ariakit.Composite>
    </>
  );
}

export default function Example() {
  const [mounted, setMounted] = createSignal(false);
  const [controlledMounted, setControlledMounted] = createSignal(false);
  const [gridMounted, setGridMounted] = createSignal(false);
  const [scrollableMounted, setScrollableMounted] = createSignal(false);

  return (
    <div class="root">
      <Ariakit.Button class="button" onClick={() => setMounted(true)}>
        Mount composite
      </Ariakit.Button>
      <Ariakit.Button class="button" onClick={() => setGridMounted(true)}>
        Mount grid
      </Ariakit.Button>
      <Ariakit.Button class="button" onClick={() => setControlledMounted(true)}>
        Mount controlled composite
      </Ariakit.Button>
      <Ariakit.Button class="button" onClick={() => setScrollableMounted(true)}>
        Mount scrollable composite
      </Ariakit.Button>
      {mounted() ? <CompositeFixture /> : null}
      {gridMounted() ? <GridFixture /> : null}
      {controlledMounted() ? <ControlledCompositeFixture /> : null}
      {scrollableMounted() ? <ScrollableCompositeFixture /> : null}
    </div>
  );
}

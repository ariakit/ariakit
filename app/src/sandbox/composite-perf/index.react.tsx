import * as Ariakit from "@ariakit/react";
import { useState } from "react";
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
      <Ariakit.Composite aria-label="Composite items" className="composite">
        {items.map((item) => (
          <Ariakit.CompositeItem key={item} className="item">
            {item}
          </Ariakit.CompositeItem>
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
            key={index}
            role="row"
            aria-setsize={itemCount}
            aria-posinset={index * 10 + 1}
            className="row"
          >
            {row.map((item) => (
              <Ariakit.CompositeItem
                key={item}
                role="gridcell"
                className="item"
              >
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
        className="scrollable"
      >
        {items.map((item) => (
          <Ariakit.CompositeItem key={item} role="option" className="item">
            {item}
          </Ariakit.CompositeItem>
        ))}
      </Ariakit.Composite>
    </Ariakit.CompositeProvider>
  );
}

function ControlledCompositeFixture() {
  const [items, setItems] = useState(controlledItems);
  const [updates, setUpdates] = useState(0);
  const composite = Ariakit.useCompositeStore({
    items,
    setItems,
    orientation: "horizontal",
  });

  const updateItems = () => {
    const rev = updates + 1;
    setItems((items) => items.map((item) => ({ ...item, rev })));
    setUpdates(rev);
  };

  return (
    <>
      <Ariakit.Button className="button" onClick={updateItems}>
        Update items
      </Ariakit.Button>
      <output aria-label="Updates">{updates}</output>
      <Ariakit.Composite
        store={composite}
        aria-label="Controlled composite items"
        className="composite"
      >
        {items.map((item) => (
          <Ariakit.CompositeItem key={item.id} id={item.id} className="item">
            {item.label}
          </Ariakit.CompositeItem>
        ))}
      </Ariakit.Composite>
    </>
  );
}

export default function Example() {
  const [mounted, setMounted] = useState(false);
  const [controlledMounted, setControlledMounted] = useState(false);
  const [gridMounted, setGridMounted] = useState(false);
  const [scrollableMounted, setScrollableMounted] = useState(false);

  return (
    <div className="root">
      <Ariakit.Button className="button" onClick={() => setMounted(true)}>
        Mount composite
      </Ariakit.Button>
      <Ariakit.Button className="button" onClick={() => setGridMounted(true)}>
        Mount grid
      </Ariakit.Button>
      <Ariakit.Button
        className="button"
        onClick={() => setControlledMounted(true)}
      >
        Mount controlled composite
      </Ariakit.Button>
      <Ariakit.Button
        className="button"
        onClick={() => setScrollableMounted(true)}
      >
        Mount scrollable composite
      </Ariakit.Button>
      {mounted ? <CompositeFixture /> : null}
      {gridMounted ? <GridFixture /> : null}
      {controlledMounted ? <ControlledCompositeFixture /> : null}
      {scrollableMounted ? <ScrollableCompositeFixture /> : null}
    </div>
  );
}

import { CollectionRenderer } from "@ariakit/solid-components/collection/collection-renderer";
import type { CollectionRendererItemObject } from "@ariakit/solid-components/collection/collection-renderer";
import { createCollectionStore } from "@ariakit/solid-components/collection/collection-store";
import { createSignal } from "solid-js";
import "./style.css";

const groupCount = 200;
const itemsPerGroup = 50;
const itemSize = 20;
const groupSize = itemsPerGroup * itemSize;

interface RendererItem extends CollectionRendererItemObject {
  id: string;
  label: string;
  items?: RendererItem[];
}

const groups = Array.from({ length: groupCount }, (_, groupIndex) => {
  const groupNumber = groupIndex + 1;
  const items = Array.from({ length: itemsPerGroup }, (_, itemIndex) => {
    const itemNumber = groupIndex * itemsPerGroup + itemIndex + 1;
    return { id: `item-${itemNumber}`, label: `Item ${itemNumber}` };
  });

  return {
    id: `group-${groupNumber}`,
    label: `Group ${groupNumber}`,
    items,
  };
}) satisfies readonly RendererItem[];

const storeItems: RendererItem[] = [];

const persistentGroupIndices = Array.from(
  { length: groupCount },
  (_, index) => index,
);

function RendererBenchmark() {
  const store = createCollectionStore({ defaultItems: storeItems });
  const [itemsVisible, setItemsVisible] = createSignal(true);
  const [updates, setUpdates] = createSignal(0);

  return (
    <section class="benchmark">
      <div class="controls">
        <button
          class="button"
          type="button"
          onClick={() => setUpdates((value) => value + 1)}
        >
          Rerender nested renderers
        </button>
        <button
          class="button"
          type="button"
          onClick={() => setItemsVisible((visible) => !visible)}
        >
          Toggle renderer items
        </button>
        <output aria-label="Updates">{updates()}</output>
        <output aria-label="Items visible">
          {itemsVisible() ? "yes" : "no"}
        </output>
      </div>
      <div class="scroller" role="region" aria-label="Renderer viewport">
        <CollectionRenderer
          id="renderer-groups"
          store={store}
          items={itemsVisible() ? groups : 0}
          itemSize={groupSize}
          persistentIndices={persistentGroupIndices}
          renderOnResize={false}
          class="renderer"
          role="list"
          aria-label="Renderer items"
        >
          {(group) => (
            <CollectionRenderer
              id={group.id}
              store={store}
              items={group.items}
              itemSize={itemSize}
              renderOnResize={false}
              ref={group.ref}
              style={group.style}
              class="group"
              role="group"
              aria-label={group.label}
            >
              {(item) => (
                <div
                  id={item.id}
                  ref={item.ref}
                  style={item.style}
                  class="item"
                  role="listitem"
                  aria-label={item.label}
                  data-update={updates()}
                >
                  {item.label}
                </div>
              )}
            </CollectionRenderer>
          )}
        </CollectionRenderer>
      </div>
    </section>
  );
}

export default function Example() {
  const [mounted, setMounted] = createSignal(false);

  return (
    <main class="root">
      <button class="button" type="button" onClick={() => setMounted(true)}>
        Mount nested renderers
      </button>
      {mounted() ? <RendererBenchmark /> : null}
    </main>
  );
}

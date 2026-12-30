import { CollectionRenderer } from "@ariakit/solid-components/collection/collection-renderer";
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import "./style.css";

// Size belongs to the rendered element, not item.style. Numeric sizes in the
// item data would let the renderer skip the DOM measurement under test.
function getItems(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    id: `measured-item-${index + 1}`,
    label: `Item ${index + 1}`,
    height: index % 2 ? 72.3 : 24.4,
  }));
}

interface ViewportProps {
  children: JSX.Element;
}

function Viewport(props: ViewportProps) {
  const [largeViewport, setLargeViewport] = createSignal(false);
  const [largeItems, setLargeItems] = createSignal(false);

  // Children keep their identity when these controls change. Resizing must
  // exercise the renderer's observers without a fixture-owned list rerender.
  return (
    <>
      <label>
        <input
          type="checkbox"
          checked={largeViewport()}
          onChange={(event) => setLargeViewport(event.currentTarget.checked)}
        />
        Larger viewport
      </label>
      <label>
        <input
          type="checkbox"
          checked={largeItems()}
          onChange={(event) => setLargeItems(event.currentTarget.checked)}
        />
        Taller items
      </label>
      <div
        role="region"
        aria-label="Measured viewport"
        tabindex={0}
        class="measured-viewport"
        data-large-viewport={largeViewport() || undefined}
        data-large-items={largeItems() || undefined}
      >
        {props.children}
      </div>
    </>
  );
}

export default function Example() {
  // Prepare the data before the mount measurement starts.
  const [items, setItems] = createSignal(getItems(1000));
  const [mounted, setMounted] = createSignal(false);

  return (
    <main class="measured-benchmark">
      <h1>Measured collection renderer</h1>
      <label>
        Item count
        <select
          value={items().length}
          disabled={mounted()}
          onChange={(event) =>
            setItems(getItems(Number(event.currentTarget.value)))
          }
        >
          <option value={1000}>1,000</option>
          <option value={10000}>10,000</option>
        </select>
      </label>
      <button
        type="button"
        disabled={mounted()}
        onClick={() => setMounted(true)}
      >
        Mount collection
      </button>
      {mounted() && (
        <Viewport>
          <CollectionRenderer
            id="measured-items"
            items={items()}
            role="list"
            aria-label="Measured items"
            overscan={1}
          >
            {(item) => (
              <div
                id={item.id}
                ref={item.ref}
                role="listitem"
                aria-label={item.label}
                class="measured-item"
                style={{
                  ...item.style,
                  height: `calc(${item.height}px + var(--extra-height))`,
                }}
              >
                {item.label}
              </div>
            )}
          </CollectionRenderer>
        </Viewport>
      )}
    </main>
  );
}

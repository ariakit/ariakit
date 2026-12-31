import { Button, createCompositeStore } from "@ariakit/solid";
import { CompositeRenderer } from "@ariakit/solid-components/composite/composite-renderer";
import type { CompositeRendererItem } from "@ariakit/solid-components/composite/composite-renderer";
import { button } from "@ariakit/ui/styles/button";
import { createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

const items = [{}, {}, {}] satisfies readonly CompositeRendererItem[];

const itemsWithNestedItems = [
  {},
  { items: [{ id: "other" }] },
  {},
] satisfies readonly CompositeRendererItem[];

function getItemsWithPrefixAndExactIds(baseId: string) {
  return [
    { id: `${baseId}/1` },
    { id: `${baseId}/1/nested` },
    {},
  ] satisfies readonly CompositeRendererItem[];
}

interface FixtureProps {
  activeId: string;
  baseId: string;
  items: readonly CompositeRendererItem[];
  label: string;
}

function Fixture({ activeId, baseId, items, label }: FixtureProps) {
  const store = createCompositeStore({ activeId });

  return (
    <section aria-label={label}>
      <CompositeRenderer<CompositeRendererItem>
        id={baseId}
        store={store}
        items={items}
        initialItems={1}
        itemSize={10}
      >
        {(item) => (
          <button
            data-index={item.index}
            id={item.id}
            ref={item.ref}
            style={item.style}
            type="button"
          >
            {label} item {item.index}
          </button>
        )}
      </CompositeRenderer>
    </section>
  );
}

function Folders() {
  const store = createCompositeStore({ defaultActiveId: "Work/Notes/Draft" });
  const [expanded, setExpanded] = createSignal(false);
  const [archive, setArchive] = createSignal(false);
  const files = ["Photos", "Music", "Videos", "Books"].map((id) => ({ id }));

  const folders = () => [
    { id: "Trash", disabled: true },
    { id: "Inbox" },
    { id: "Work" },
    { id: "Work/Notes" },
    { id: "Home", items: expanded() ? files : files.slice(0, 2) },
    { id: "Sent" },
  ];

  return (
    <section class="grid gap-2">
      <Button
        {...styles(button)}
        onClick={() => {
          setExpanded(true);
          store.setActiveId("Books");
        }}
      >
        Open home folder
      </Button>
      <Button {...styles(button)} onClick={() => setArchive(true)}>
        Show archive
      </Button>
      <div class="h-40 overflow-auto">
        <CompositeRenderer<CompositeRendererItem>
          role="list"
          aria-label="Folders"
          store={store}
          items={archive() ? 1000 : folders()}
          itemSize={25}
          scrollElement={null}
          aria-setsize={archive() ? 1005 : expanded() ? 11 : undefined}
          aria-posinset={archive() ? 6 : expanded() ? 3 : 1}
        >
          {(item) => (
            <div
              ref={item.ref}
              style={item.style}
              role="listitem"
              aria-posinset={item["aria-posinset"]}
              aria-setsize={item["aria-setsize"]}
            >
              {archive() ? `Archive ${item.index + 1}` : item.id}
            </div>
          )}
        </CompositeRenderer>
      </div>
    </section>
  );
}

export default function Example() {
  return (
    <>
      <Fixture
        activeId="composite-generated/1/nested"
        baseId="composite-generated"
        items={items}
        label="generated"
      />
      <Fixture
        activeId="composite-partial-nested/1/nested"
        baseId="composite-partial-nested"
        items={itemsWithNestedItems}
        label="partial-nested"
      />
      <Fixture
        activeId="other"
        baseId="composite-explicit-nested"
        items={itemsWithNestedItems}
        label="explicit-nested"
      />
      <Fixture
        activeId="composite-exact-over-prefix/1/nested"
        baseId="composite-exact-over-prefix"
        items={getItemsWithPrefixAndExactIds("composite-exact-over-prefix")}
        label="exact-over-prefix"
      />
      <Fixture
        activeId="composite-longest-prefix/1/nested/deeper"
        baseId="composite-longest-prefix"
        items={getItemsWithPrefixAndExactIds("composite-longest-prefix")}
        label="longest-prefix"
      />
      <Folders />
    </>
  );
}

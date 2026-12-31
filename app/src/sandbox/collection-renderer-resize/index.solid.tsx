import * as ak from "@ariakit/solid";
import { CollectionRenderer } from "@ariakit/solid-components/collection/collection-renderer";
import { button } from "@ariakit/ui/styles/button";
import { createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

const messages = Array.from({ length: 1000 }, (_, index) => ({
  id: `message-${index + 1}`,
  label: `Message ${index + 1}`,
}));

function Inbox() {
  const [filtered, setFiltered] = createSignal(false);
  const [compact, setCompact] = createSignal(false);
  const [extra, setExtra] = createSignal(0);

  return (
    <ak.CollectionProvider>
      <section class="grid gap-2">
        <ak.Button {...styles(button)} onClick={() => setCompact(true)}>
          Compact rows
        </ak.Button>
        <ak.Button {...styles(button)} onClick={() => setFiltered(!filtered())}>
          Toggle unread only
        </ak.Button>
        <ak.Button {...styles(button)} onClick={() => setExtra(extra() + 40)}>
          Expand first message
        </ak.Button>
        <div
          role="region"
          aria-label="Inbox"
          class="h-[120px] overflow-auto [overflow-anchor:none]"
        >
          <CollectionRenderer
            items={filtered() ? messages.slice(-1) : messages}
            // Keep the inbox as the viewport even when one message fits.
            scrollElement={(node) => node.parentElement}
            role="list"
            overscan={0}
            unstable_anchorId="message-3"
            persistentIndices={[0, 2]}
          >
            {(item) => (
              <ak.CollectionItem
                id={item.id}
                ref={item.ref}
                role="listitem"
                class="leading-[20px]"
                style={{
                  ...item.style,
                  height: `${(compact() ? 20 : 40) + (item.index ? 0 : extra())}px`,
                }}
              >
                {item.label}
              </ak.CollectionItem>
            )}
          </CollectionRenderer>
        </div>
      </section>
    </ak.CollectionProvider>
  );
}

function Pages() {
  const [small, setSmall] = createSignal(false);

  return (
    <section class="grid gap-2">
      <ak.Button {...styles(button)} onClick={() => setSmall(!small())}>
        Resize pages
      </ak.Button>
      <div role="region" aria-label="Book" class="h-[80px] overflow-auto">
        <div
          role="region"
          aria-label="Pages"
          class="overflow-auto"
          style={{ height: small() ? "40px" : "200px" }}
        >
          <CollectionRenderer
            role="list"
            items={10}
            itemSize={20}
            overscan={0}
            persistentIndices={[9, 0, 9, -1, 10]}
          >
            {(item) => (
              <div
                role="listitem"
                ref={item.ref}
                style={item.style}
                // Text taller than its line would make this box scroll in
                // Firefox.
                class="text-xs leading-[20px]"
              >
                Page {item.index + 1}
              </div>
            )}
          </CollectionRenderer>
        </div>
      </div>
    </section>
  );
}

const dayGroups = [
  {
    id: "weekdays",
    items: ["M", "T", "W", "T", "F"],
    itemSize: 25,
    gap: 2,
    padding: 3,
  },
  { id: "weekend", items: ["S", "S"], itemSize: 25, gap: 2, padding: 3 },
];

function Calendar() {
  const [open, setOpen] = createSignal(false);

  return (
    <section class="grid gap-2">
      <ak.Button {...styles(button)} onClick={() => setOpen(true)}>
        Show days
      </ak.Button>
      <div
        role="region"
        aria-label="Days"
        class="h-10 w-[50px] overflow-x-auto overflow-y-hidden"
      >
        <CollectionRenderer
          items={dayGroups}
          persistentIndices={[0, 1]}
          orientation="horizontal"
          overscan={0}
          scrollElement={(node) => (open() ? node.parentElement : null)}
        >
          {(group) => (
            <CollectionRenderer
              id={group.id}
              ref={group.ref}
              style={group.style}
              role="list"
              aria-label={group.id}
              items={group.items}
              itemSize={group.itemSize}
              gap={group.gap}
              padding={group.padding}
            >
              {(item) => (
                <span role="listitem" ref={item.ref} style={item.style}>
                  {item.value}
                </span>
              )}
            </CollectionRenderer>
          )}
        </CollectionRenderer>
      </div>
    </section>
  );
}

function Drafts() {
  const [fixed, setFixed] = createSignal(true);
  const [items, setItems] = createSignal([
    { id: "first", label: "Draft" },
    { id: "second", label: "Reply" },
  ]);

  return (
    <section class="grid gap-2">
      <ak.Button
        {...styles(button)}
        onClick={() =>
          setItems([
            { id: "second", label: "Reply" },
            { id: "first", label: "Follow-up" },
          ])
        }
      >
        Reorder drafts
      </ak.Button>
      <ak.Button {...styles(button)} onClick={() => setFixed(false)}>
        Fit drafts
      </ak.Button>
      <ak.CollectionProvider items={items()}>
        <CollectionRenderer<{ id: string; label: string }>
          role="list"
          itemSize={fixed() ? 30 : undefined}
          initialItems={2}
          scrollElement={null}
          gap={3}
          padding={5}
        >
          {(item) => (
            <div role="listitem" ref={item.ref} style={item.style}>
              <label class="block h-[40px]">
                {item.index + 1}
                <input aria-label={item.label} placeholder={item.label} />
              </label>
            </div>
          )}
        </CollectionRenderer>
      </ak.CollectionProvider>
    </section>
  );
}

export default function Example() {
  return (
    <main class="grid grid-cols-2 items-start gap-4 p-4">
      <Inbox />
      <Pages />
      <Calendar />
      <Drafts />
    </main>
  );
}

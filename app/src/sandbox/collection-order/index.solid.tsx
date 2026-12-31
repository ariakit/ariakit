import {
  Collection,
  CollectionItem,
  createCollectionStore,
  useStoreState,
} from "@ariakit/solid";
import { createSignal, For } from "solid-js";

export default function Example() {
  const store = createCollectionStore();
  const rendered = useStoreState(store, "renderedItems");
  const [items, setItems] = createSignal(["Apple", "Pear", "Orange"]);
  const [register, setRegister] = createSignal(true);
  return (
    <Collection store={store} class="grid gap-2">
      <button
        class="rounded border px-3 py-1"
        onClick={() => setItems(items().toReversed())}
      >
        Reverse
      </button>
      <button
        class="rounded border px-3 py-1"
        onClick={() => setRegister(!register())}
      >
        Toggle Pear
      </button>
      <button
        class="rounded border px-3 py-1"
        onClick={() => setItems(items().slice(1))}
      >
        Remove first
      </button>
      <output aria-label="Rendered order">
        {rendered()
          .map((item) => item.id)
          .join(", ")}
      </output>
      <For each={items()}>
        {(item) => (
          <CollectionItem
            id={item}
            shouldRegisterItem={item !== "Pear" || register()}
          >
            <input
              class="rounded border p-2"
              aria-label={item}
              placeholder={item}
            />
          </CollectionItem>
        )}
      </For>
    </Collection>
  );
}

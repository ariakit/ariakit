import {
  Collection,
  CollectionItem,
  useCollectionStore,
  useStoreState,
} from "@ariakit/react";
import { useState } from "react";

export default function Example() {
  const store = useCollectionStore();
  const rendered = useStoreState(store, "renderedItems");
  const [items, setItems] = useState(["Apple", "Pear", "Orange"]);
  const [register, setRegister] = useState(true);
  return (
    <Collection store={store} className="grid gap-2">
      <button
        className="rounded border px-3 py-1"
        onClick={() => setItems(items.toReversed())}
      >
        Reverse
      </button>
      <button
        className="rounded border px-3 py-1"
        onClick={() => setRegister(!register)}
      >
        Toggle Pear
      </button>
      <button
        className="rounded border px-3 py-1"
        onClick={() => setItems(items.slice(1))}
      >
        Remove first
      </button>
      <output aria-label="Rendered order">
        {rendered.map((item) => item.id).join(", ")}
      </output>
      {items.map((item) => (
        <CollectionItem
          key={item}
          id={item}
          shouldRegisterItem={item !== "Pear" || register}
        >
          <input
            className="rounded border p-2"
            aria-label={item}
            placeholder={item}
          />
        </CollectionItem>
      ))}
    </Collection>
  );
}

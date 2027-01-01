import {
  Button,
  Collection,
  CollectionItem,
  useCollectionStore,
  useStoreState,
} from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { useState } from "react";

function MoreFruits() {
  const [open, setOpen] = useState(false);
  return (
    <>
      {open && (
        <>
          <CollectionItem>Orange</CollectionItem>
          <CollectionItem>Strawberry</CollectionItem>
        </>
      )}
      <Button
        onClick={() => setOpen(!open)}
        {...button.jsx({ $lightnessPush: true })}
      >
        {open ? "Show less" : "Show more"}
      </Button>
    </>
  );
}

export default function Example() {
  const collection = useCollectionStore();
  const count = useStoreState(
    collection,
    (state) => state.renderedItems.length,
  );
  return (
    <Collection store={collection} className="grid w-56 max-w-full gap-2">
      <div role="status">Number of fruits: {count}</div>
      <CollectionItem>Apple</CollectionItem>
      <CollectionItem>Grape</CollectionItem>
      <MoreFruits />
    </Collection>
  );
}

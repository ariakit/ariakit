import * as Ariakit from "@ariakit/solid";
import "./style.css";

export default function Example() {
  const collection = Ariakit.createCollectionStore();
  const length = Ariakit.useStoreState(
    collection,
    (state) => state.renderedItems.length,
  );
  return (
    <Ariakit.Collection store={collection} class="collection">
      <div>Items count: {length()}</div>
      <Ariakit.CollectionItem>🍎 Apple</Ariakit.CollectionItem>
      <Ariakit.CollectionItem>🍇 Grape</Ariakit.CollectionItem>
      <Ariakit.CollectionItem>🍊 Orange</Ariakit.CollectionItem>
    </Ariakit.Collection>
  );
}

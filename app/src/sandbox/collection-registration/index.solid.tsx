import * as Ariakit from "@ariakit/solid";
import { useCollectionItem } from "@ariakit/solid-components/collection/collection-item";
import { button } from "@ariakit/ui/styles/button";
import { createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

function UncontrolledCollection() {
  const collection = Ariakit.createCollectionStore();
  const count = Ariakit.useStoreState(
    collection,
    (state) => state.renderedItems.length,
  );

  return (
    <Ariakit.Collection store={collection}>
      <output aria-label="Uncontrolled items">{count()}</output>
      <Ariakit.CollectionItem>Apple</Ariakit.CollectionItem>
      <Ariakit.CollectionItem>Grape</Ariakit.CollectionItem>
      <Ariakit.CollectionItem>Orange</Ariakit.CollectionItem>
    </Ariakit.Collection>
  );
}

function ControlledCollection() {
  const [items, setItems] = createSignal<Ariakit.CollectionStoreState["items"]>(
    [],
  );

  const collection = Ariakit.createCollectionStore({
    get items() {
      return items();
    },
    setItems,
  });

  return (
    <Ariakit.Collection store={collection}>
      <output aria-label="Controlled items">{items().length}</output>
      <Ariakit.CollectionItem>Apple</Ariakit.CollectionItem>
      <Ariakit.CollectionItem>Grape</Ariakit.CollectionItem>
      <Ariakit.CollectionItem>Orange</Ariakit.CollectionItem>
    </Ariakit.Collection>
  );
}

function ControlledProviderCollection() {
  const [items, setItems] = createSignal<Ariakit.CollectionStoreState["items"]>(
    [],
  );

  return (
    <Ariakit.CollectionProvider setItems={setItems}>
      <output aria-label="Provider items">{items().length}</output>
      <Ariakit.CollectionItem>Apple</Ariakit.CollectionItem>
      <Ariakit.CollectionItem>Grape</Ariakit.CollectionItem>
      <Ariakit.CollectionItem>Orange</Ariakit.CollectionItem>
    </Ariakit.CollectionProvider>
  );
}

interface CustomItem {
  id: string;
  element?: HTMLElement | null;
  custom?: boolean;
}

function CustomItemCollection() {
  const collection = Ariakit.createCollectionStore<CustomItem>({
    defaultItems: [],
  });
  const getItem = (item: CustomItem) => ({ ...item, custom: true });
  const renderedItems = Ariakit.useStoreState(collection, "renderedItems");
  const customItems = () => renderedItems().filter((item) => item.custom);

  return (
    <Ariakit.Collection store={collection}>
      <output aria-label="Custom items">{customItems().length}</output>
      <Ariakit.CollectionItem>Apple</Ariakit.CollectionItem>
      <Ariakit.CollectionItem getItem={getItem}>Grape</Ariakit.CollectionItem>
      <Ariakit.CollectionItem>Orange</Ariakit.CollectionItem>
    </Ariakit.Collection>
  );
}

function UnregisteredItemCollection() {
  const collection = Ariakit.createCollectionStore();
  const count = Ariakit.useStoreState(
    collection,
    (state) => state.renderedItems.length,
  );

  return (
    <Ariakit.Collection store={collection}>
      <output aria-label="Registered items">{count()}</output>
      <Ariakit.CollectionItem>Apple</Ariakit.CollectionItem>
      <Ariakit.CollectionItem>Grape</Ariakit.CollectionItem>
      <Ariakit.CollectionItem shouldRegisterItem={false}>
        Orange
      </Ariakit.CollectionItem>
    </Ariakit.Collection>
  );
}

function ShoppingLists() {
  const groceries = Ariakit.createCollectionStore();
  const favorites = Ariakit.createCollectionStore();
  const groceryItems = Ariakit.useStoreState(groceries, "renderedItems");
  const favoriteItems = Ariakit.useStoreState(favorites, "renderedItems");
  const [favorite, setFavorite] = createSignal(false);
  const [saved, setSaved] = createSignal(false);
  const [fruit, setFruit] = createSignal("Pear");

  return (
    <Ariakit.Collection store={groceries} class="grid gap-2">
      <Ariakit.CollectionItem<"section">
        id="Milk"
        tabindex={-1}
        store={saved() ? favorites : groceries}
        render={
          saved()
            ? (props) => <section {...props} aria-label="Saved milk" />
            : undefined
        }
      >
        Milk
      </Ariakit.CollectionItem>
      <Ariakit.Collection>
        <Ariakit.CollectionItem>Suggested fruit</Ariakit.CollectionItem>
      </Ariakit.Collection>
      <Ariakit.CollectionProvider store={favorite() ? favorites : groceries}>
        <Ariakit.Collection>
          <Ariakit.CollectionItem id={fruit()}>
            <input aria-label="Shopping note" placeholder="Shopping note" />
          </Ariakit.CollectionItem>
        </Ariakit.Collection>
      </Ariakit.CollectionProvider>
      <Ariakit.Button {...styles(button)} onClick={() => setFruit("Apple")}>
        Substitute apple
      </Ariakit.Button>
      <Ariakit.Button {...styles(button)} onClick={() => setFavorite(true)}>
        Move to favorites
      </Ariakit.Button>
      <Ariakit.Button {...styles(button)} onClick={() => setSaved(true)}>
        Save milk
      </Ariakit.Button>
      <Ariakit.Button
        {...styles(button)}
        onClick={() => favorites.item("Milk")?.element?.focus()}
      >
        Go to saved milk
      </Ariakit.Button>
      <output aria-label="Groceries">
        {groceryItems()
          .map((item) => item.id)
          .join(", ")}
      </output>
      <output aria-label="Favorites">
        {favoriteItems()
          .map((item) => item.id)
          .join(", ")}
      </output>
    </Ariakit.Collection>
  );
}

interface Product {
  id: string;
  name?: string;
  price?: number;
}

function ProductDetails() {
  const store = Ariakit.createCollectionStore<Product>({ defaultItems: [] });
  const items = Ariakit.useStoreState(store, "items");
  const [visible, setVisible] = createSignal(true);
  const [name, setName] = createSignal("Pear");
  const note = useCollectionItem({
    store,
    getItem: (item) => ({ ...item, name: "Gift note" }),
  });

  return (
    <Ariakit.Collection store={store} class="grid gap-2">
      <Ariakit.Button
        {...styles(button)}
        onClick={() => setVisible(!visible())}
      >
        Toggle details
      </Ariakit.Button>
      {visible() && (
        <>
          <Ariakit.CollectionItem
            id="product"
            getItem={(item) => ({ ...item, name: name() })}
            render={(props) => (
              <Ariakit.CollectionItem
                {...props}
                getItem={(item) => ({ ...item, name: "Fruit", price: 2 })}
              />
            )}
          >
            <input
              aria-label="Product name"
              value={name()}
              onInput={(event) => setName(event.currentTarget.value)}
            />
          </Ariakit.CollectionItem>
          <Ariakit.Role {...note}>Gift note</Ariakit.Role>
        </>
      )}
      <output aria-label="Order summary">
        {items()
          .map((item) =>
            item.price ? `${item.name} $${item.price}` : item.name,
          )
          .sort((a, b) => (a ?? "").localeCompare(b ?? ""))
          .join(", ") || "Empty"}
      </output>
    </Ariakit.Collection>
  );
}

export default function Example() {
  return (
    <main>
      <h1>Collection registration</h1>
      <UncontrolledCollection />
      <ControlledCollection />
      <ControlledProviderCollection />
      <CustomItemCollection />
      <UnregisteredItemCollection />
      <ShoppingLists />
      <ProductDetails />
    </main>
  );
}

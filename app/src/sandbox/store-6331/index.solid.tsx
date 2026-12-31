import * as Ariakit from "@ariakit/solid";
import { createStore, init, sync } from "@ariakit/store";
import { onCleanup } from "solid-js";

const MAX_IN_STOCK = 5;

export default function Example() {
  const cartStore = createStore({ quantity: 0 });
  const summaryStore = createStore({ quantity: 0 });
  const quantityStore = createStore({ quantity: 0 }, cartStore, summaryStore);

  onCleanup(
    sync(cartStore, ["quantity"], (state) => {
      if (state.quantity <= MAX_IN_STOCK) return;
      cartStore.setState("quantity", MAX_IN_STOCK);
    }),
  );
  onCleanup(init(quantityStore));
  const quantity = Ariakit.useStoreState(quantityStore, "quantity");
  const cartQuantity = Ariakit.useStoreState(cartStore, "quantity");
  const summaryQuantity = Ariakit.useStoreState(summaryStore, "quantity");

  return (
    <div class="flex flex-col items-start gap-3">
      <Ariakit.Button
        class="rounded bg-blue-600 px-3 py-1 text-white"
        onClick={() => {
          quantityStore.setState("quantity", (quantity) => quantity + 3);
        }}
      >
        Add 3
      </Ariakit.Button>
      <p>
        Selected: <output aria-label="Selected">{quantity()}</output>
      </p>
      <p>
        Cart: <output aria-label="Cart">{cartQuantity()}</output>
      </p>
      <p>
        Order summary:{" "}
        <output aria-label="Order summary">{summaryQuantity()}</output>
      </p>
    </div>
  );
}

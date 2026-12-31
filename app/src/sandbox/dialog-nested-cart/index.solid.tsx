import {
  Button,
  Dialog,
  DialogDescription,
  DialogDismiss,
  DialogHeading,
  VisuallyHidden,
} from "@ariakit/solid";
import { createSignal, For } from "solid-js";

export default function Example() {
  const [cartOpen, setCartOpen] = createSignal(false);
  const [removing, setRemoving] = createSignal("");
  const [products, setProducts] = createSignal([
    "Summer T-Shirt",
    "Warm Jacket",
    "Slim Shorts",
  ]);

  const confirmRemove = () => {
    setProducts((products) => {
      return products.filter((product) => product !== removing());
    });
  };

  return (
    <>
      <Button onClick={() => setCartOpen(true)} class="button">
        View Cart
      </Button>

      <Dialog
        open={cartOpen()}
        onClose={() => setCartOpen(false)}
        backdrop={(props) => (
          <div {...props} class="backdrop fixed inset-0 bg-black/20" />
        )}
        class="dialog fixed inset-x-4 top-20 mx-auto max-w-lg rounded bg-white p-6"
      >
        <div class="header">
          <DialogHeading class="heading">Your Shopping Cart</DialogHeading>
          <DialogDismiss class="button secondary dismiss" />
        </div>

        <table class="table">
          <tbody class="table-body">
            <For each={products()}>
              {(product) => (
                <tr>
                  <td class="table-cell">{product}</td>
                  <td class="table-cell">
                    <Button
                      onClick={() => setRemoving(product)}
                      class="button danger"
                    >
                      Remove
                      <VisuallyHidden> {product}</VisuallyHidden>
                    </Button>
                  </td>
                </tr>
              )}
            </For>
          </tbody>
        </table>

        <DialogDismiss class="button primary">Checkout</DialogDismiss>
      </Dialog>

      <Dialog
        unmountOnHide
        open={!!removing()}
        onClose={() => setRemoving("")}
        backdrop={(props) => (
          <div {...props} class="backdrop fixed inset-0 bg-black/20" />
        )}
        class="dialog fixed inset-x-4 top-32 mx-auto max-w-sm rounded bg-white p-6"
      >
        <DialogHeading class="heading">Remove product</DialogHeading>
        <DialogDescription class="description">
          Are you sure you want to remove &quot;{removing()}&quot; from your
          cart?
        </DialogDescription>
        <div class="buttons">
          <DialogDismiss onClick={confirmRemove} class="button danger">
            Remove
          </DialogDismiss>
          <DialogDismiss autoFocus class="button secondary">
            Cancel
          </DialogDismiss>
        </div>
      </Dialog>
    </>
  );
}

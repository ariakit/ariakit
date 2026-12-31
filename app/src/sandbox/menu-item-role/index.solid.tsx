import * as Ariakit from "@ariakit/solid";
import { createSignal, Show } from "solid-js";

function ComboboxContent(props: { role: "tree" | "listbox" }) {
  const combobox = Ariakit.useComboboxContext();
  return (
    <Show keyed when={props.role}>
      {(role) => (
        <div ref={combobox?.setContentElement} role={role} aria-label="Fruits">
          <Ariakit.ComboboxItem value="Apple" />
        </div>
      )}
    </Show>
  );
}

export default function Example() {
  const [tree, setTree] = createSignal(false);
  const [listbox, setListbox] = createSignal(false);
  const menuRole = (): "menu" | "listbox" => (listbox() ? "listbox" : "menu");
  return (
    <div class="flex flex-col items-start gap-4 p-4">
      <Ariakit.MenuProvider>
        <Ariakit.MenuButton>Actions</Ariakit.MenuButton>
        <Show keyed when={menuRole()}>
          {(role) => (
            <Ariakit.Menu role={role} hideOnInteractOutside={false}>
              <Ariakit.MenuItem>Edit</Ariakit.MenuItem>
            </Ariakit.Menu>
          )}
        </Show>
      </Ariakit.MenuProvider>
      <button type="button" onClick={() => setListbox(!listbox())}>
        Change the menu role
      </button>
      <Ariakit.MenuProvider>
        <Ariakit.MenuButton>Views</Ariakit.MenuButton>
        <Ariakit.Menu role={menuRole()} hideOnInteractOutside={false}>
          {/* The item is memoized. This prop makes it render with the menu. */}
          <Ariakit.MenuItem title={menuRole()}>Board</Ariakit.MenuItem>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>
      <Ariakit.ComboboxProvider defaultOpen>
        <Ariakit.Combobox aria-label="Fruit" />
        <ComboboxContent role={tree() ? "tree" : "listbox"} />
      </Ariakit.ComboboxProvider>
      <button type="button" onClick={() => setTree(!tree())}>
        Change the combobox role
      </button>
    </div>
  );
}

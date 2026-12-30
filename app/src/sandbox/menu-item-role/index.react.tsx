import * as Ariakit from "@ariakit/react";
import { useState } from "react";

function ComboboxContent({ role }: { role: string }) {
  const combobox = Ariakit.useComboboxContext();
  return (
    <div
      key={role}
      ref={combobox?.setContentElement}
      role={role}
      aria-label="Fruits"
    >
      <Ariakit.ComboboxItem value="Apple" />
    </div>
  );
}

export default function Example() {
  const [tree, setTree] = useState(false);
  const [listbox, setListbox] = useState(false);
  const menuRole = listbox ? "listbox" : "menu";
  return (
    <div className="flex flex-col items-start gap-4 p-4">
      <Ariakit.MenuProvider>
        <Ariakit.MenuButton>Actions</Ariakit.MenuButton>
        <Ariakit.Menu
          key={menuRole}
          role={menuRole}
          hideOnInteractOutside={false}
        >
          <Ariakit.MenuItem>Edit</Ariakit.MenuItem>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>
      <button type="button" onClick={() => setListbox(!listbox)}>
        Change the menu role
      </button>
      <Ariakit.MenuProvider>
        <Ariakit.MenuButton>Views</Ariakit.MenuButton>
        <Ariakit.Menu role={menuRole} hideOnInteractOutside={false}>
          {/* The item is memoized. This prop makes it render with the menu. */}
          <Ariakit.MenuItem title={menuRole}>Board</Ariakit.MenuItem>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>
      <Ariakit.ComboboxProvider defaultOpen>
        <Ariakit.Combobox aria-label="Fruit" />
        <ComboboxContent role={tree ? "tree" : "listbox"} />
      </Ariakit.ComboboxProvider>
      <button type="button" onClick={() => setTree(!tree)}>
        Change the combobox role
      </button>
    </div>
  );
}

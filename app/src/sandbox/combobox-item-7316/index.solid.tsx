import * as Ariakit from "@ariakit/solid";
import { useComboboxItem } from "@ariakit/solid-components/combobox/combobox-item";

function NestedListbox() {
  const store = Ariakit.createComboboxStore({ defaultOpen: true });
  const itemProps = useComboboxItem({ store, value: "Inner item" });

  return (
    <>
      <Ariakit.Combobox store={store} aria-label="Inner combobox" />
      <Ariakit.ComboboxPopover
        store={store}
        role="listbox"
        aria-label="Inner list"
      >
        <Ariakit.Role {...itemProps} />
      </Ariakit.ComboboxPopover>
    </>
  );
}

function StandaloneMenu() {
  const store = Ariakit.createComboboxStore({ defaultOpen: true });
  const itemProps = useComboboxItem({ store, value: "Standalone item" });

  return (
    <>
      <Ariakit.Combobox store={store} aria-label="Standalone combobox" />
      <Ariakit.ComboboxPopover
        store={store}
        role="menu"
        aria-label="Standalone menu"
      >
        <Ariakit.Role {...itemProps} />
      </Ariakit.ComboboxPopover>
    </>
  );
}

export default function Example() {
  return (
    <>
      <Ariakit.ComboboxProvider defaultOpen>
        <Ariakit.Combobox aria-label="Outer combobox" />
        <Ariakit.ComboboxPopover role="menu" aria-label="Outer menu">
          <NestedListbox />
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
      <StandaloneMenu />
    </>
  );
}

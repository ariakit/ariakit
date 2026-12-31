import * as Ariakit from "@ariakit/solid";
import "./style.css";

const pageItems = Array.from(
  { length: 5000 },
  (_, index) => `Element ${index + 1}`,
);

const items = Array.from({ length: 200 }, (_, index) => `Item ${index + 1}`);

export default function Example() {
  return (
    <div class="root">
      <Ariakit.ComboboxProvider>
        <Ariakit.ComboboxLabel class="label">
          Search items
        </Ariakit.ComboboxLabel>
        <Ariakit.Combobox class="combobox" placeholder="Search items" />
        <Ariakit.ComboboxPopover
          class="popover"
          gutter={4}
          sameWidth
          unmountOnHide
        >
          {items.map((item) => (
            <Ariakit.ComboboxItem class="popover-item" value={item} />
          ))}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
      <div class="grid">
        {pageItems.map((item) => (
          <button class="card" type="button">
            {item}
          </button>
        ))}
      </div>
    </div>
  );
}

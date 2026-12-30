import {
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxItem,
  ComboboxPopover,
  ComboboxProvider,
  ComboboxSelect,
  ComboboxSelectLabel,
} from "@ariakit/solid";
import "./style.css";

export default function Example() {
  return (
    <div class="wrapper">
      <ComboboxProvider defaultSelectedValue="Apple">
        <ComboboxSelectLabel>Favorite food</ComboboxSelectLabel>
        <ComboboxSelect class="button" />
        <ComboboxPopover gutter={4} sameWidth class="popover">
          <ComboboxGroup class="group">
            <ComboboxGroupLabel class="group-label">
              Fruits &amp; Vegetables
            </ComboboxGroupLabel>
            <ComboboxItem class="select-item" value="Apple" />
            <ComboboxItem class="select-item" value="Banana" />
            <ComboboxItem class="select-item" value="Grape" />
            <ComboboxItem class="select-item" value="Orange" />
          </ComboboxGroup>
          <ComboboxGroup class="group group-separator">
            <ComboboxGroupLabel class="group-label">Dairy</ComboboxGroupLabel>
            <ComboboxItem class="select-item" value="Milk" />
            <ComboboxItem class="select-item" value="Cheese" />
            <ComboboxItem class="select-item" value="Yogurt" />
          </ComboboxGroup>
          <ComboboxGroup class="group group-separator">
            <ComboboxGroupLabel class="group-label">
              Beverages
            </ComboboxGroupLabel>
            <ComboboxItem class="select-item" value="Water" />
            <ComboboxItem class="select-item" value="Juice" />
            <ComboboxItem class="select-item" value="Soda" />
          </ComboboxGroup>
          <ComboboxGroup class="group group-separator">
            <ComboboxGroupLabel class="group-label">Snacks</ComboboxGroupLabel>
            <ComboboxItem class="select-item" value="Chips" />
            <ComboboxItem class="select-item" value="Nuts" />
            <ComboboxItem class="select-item" value="Candy" />
          </ComboboxGroup>
        </ComboboxPopover>
      </ComboboxProvider>
    </div>
  );
}

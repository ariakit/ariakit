import * as Ariakit from "@ariakit/solid";
import "./style.css";

export default function Example() {
  return (
    <div class="wrapper">
      <Ariakit.ComboboxProvider defaultSelectedValue="Apple">
        <Ariakit.ComboboxSelectLabel class="label">
          Favorite fruit
        </Ariakit.ComboboxSelectLabel>
        <Ariakit.ComboboxSelect class="button" />
        <Ariakit.ComboboxPopover
          portal
          sameWidth
          unmountOnHide
          gutter={4}
          class="popover"
        >
          <Ariakit.ComboboxItem class="select-item" value="Apple" />
          <Ariakit.ComboboxItem class="select-item" value="Banana" />
          <Ariakit.ComboboxItem class="select-item" value="Grape" />
          <Ariakit.ComboboxItem class="select-item" value="Orange" />
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </div>
  );
}

import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";
import Square from "./square.solid.tsx";
import "./style.css";

export default function Example() {
  const [value, setValue] = createSignal("Center");
  const combobox = Ariakit.createComboboxStore({
    get selectedValue() {
      return value();
    },
    setSelectedValue: setValue,
  });

  const renderItem = (value: string) => (
    <Ariakit.ComboboxItem
      role="gridcell"
      value={value}
      class="select-item"
      focusOnHover={(event) => {
        // When the mouse leaves the item, we don't want to unset the active
        // item.
        if (event.type === "mouseleave") return false;
        // By default, hovering over an item doesn't focus it, nor does it set
        // the value. So we need to manually "move" to the item so it gets
        // focused and the value is set.
        combobox.move(event.currentTarget.id);
        return true;
      }}
    >
      <Ariakit.VisuallyHidden>{value}</Ariakit.VisuallyHidden>
    </Ariakit.ComboboxItem>
  );

  return (
    <div class="wrapper">
      <Ariakit.ComboboxProvider
        store={combobox}
        placement="bottom"
        selectOnMove
      >
        <Ariakit.ComboboxSelectLabel>Position</Ariakit.ComboboxSelectLabel>
        <Ariakit.ComboboxSelect showOnKeyDown={false} class="button">
          <Square value={value()} />
          {value()}
          <Ariakit.ComboboxSelectArrow />
        </Ariakit.ComboboxSelect>
        <Ariakit.ComboboxPopover role="grid" class="popover">
          <Ariakit.PopoverArrow class="arrow" />
          <Ariakit.ComboboxRow class="row">
            {renderItem("Top Left")}
            {renderItem("Top Center")}
            {renderItem("Top Right")}
          </Ariakit.ComboboxRow>
          <Ariakit.ComboboxRow class="row">
            {renderItem("Center Left")}
            {renderItem("Center")}
            {renderItem("Center Right")}
          </Ariakit.ComboboxRow>
          <Ariakit.ComboboxRow class="row">
            {renderItem("Bottom Left")}
            {renderItem("Bottom Center")}
            {renderItem("Bottom Right")}
          </Ariakit.ComboboxRow>
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </div>
  );
}

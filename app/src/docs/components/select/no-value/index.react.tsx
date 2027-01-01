import {
  ComboboxItem,
  ComboboxPopover,
  ComboboxProvider,
  ComboboxSelect,
  ComboboxSelectArrow,
  ComboboxSelectedValue,
} from "@ariakit/react";
import { ComboboxSelectLabel } from "@ariakit/ui/components/combobox.ariakit.react";
import {
  comboboxItem,
  comboboxPopover,
  comboboxSelect,
} from "@ariakit/ui/styles/combobox";

export default function Example() {
  return (
    <ComboboxProvider defaultSelectedValue="">
      <div className="grid grid-cols-[minmax(0,16rem)] gap-2">
        <ComboboxSelectLabel>Favorite fruit</ComboboxSelectLabel>
        <ComboboxSelect
          {...comboboxSelect.jsx({
            $kind: "field",
            className: "items-center justify-between",
          })}
        >
          <ComboboxSelectedValue fallback="Choose a fruit" />
          <ComboboxSelectArrow />
        </ComboboxSelect>
      </div>
      <ComboboxPopover
        portal
        sameWidth
        gutter={8}
        shift="content"
        {...comboboxPopover.jsx()}
      >
        <ComboboxItem value="Apple" {...comboboxItem.jsx()} />
        <ComboboxItem value="Banana" {...comboboxItem.jsx()} />
        <ComboboxItem value="Orange" {...comboboxItem.jsx()} />
      </ComboboxPopover>
    </ComboboxProvider>
  );
}

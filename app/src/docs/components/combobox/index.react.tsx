import {
  ComboboxItem,
  ComboboxPopover,
  ComboboxProvider,
} from "@ariakit/react";
import {
  ComboboxInput,
  ComboboxLabel,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { comboboxItem, comboboxPopover } from "@ariakit/ui/styles/combobox";

export default function Example() {
  return (
    <ComboboxProvider>
      <div className="grid grid-cols-[minmax(0,16rem)] gap-2">
        <ComboboxLabel>Your favorite fruit</ComboboxLabel>
        <ComboboxInput autoComplete="none" placeholder="e.g., Apple" />
      </div>
      <ComboboxPopover
        portal
        sameWidth
        gutter={8}
        shift="content"
        {...comboboxPopover.jsx()}
      >
        <ComboboxItem
          value="Apple"
          {...comboboxItem.jsx({ $hoverOffset: true })}
        />
        <ComboboxItem
          value="Grape"
          {...comboboxItem.jsx({ $hoverOffset: true })}
        />
        <ComboboxItem
          value="Orange"
          {...comboboxItem.jsx({ $hoverOffset: true })}
        />
        <ComboboxItem
          value="Strawberry"
          {...comboboxItem.jsx({ $hoverOffset: true })}
        />
        <ComboboxItem
          value="Watermelon"
          {...comboboxItem.jsx({ $hoverOffset: true })}
        />
      </ComboboxPopover>
    </ComboboxProvider>
  );
}

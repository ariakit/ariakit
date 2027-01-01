import {
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxItem,
  ComboboxPopover,
  ComboboxProvider,
} from "@ariakit/react";
import {
  ComboboxInput,
  ComboboxLabel,
} from "@ariakit/ui/components/combobox.ariakit.react";
import {
  comboboxGroup,
  comboboxGroupLabel,
  comboboxItem,
  comboboxPopover,
} from "@ariakit/ui/styles/combobox";

export default function Example() {
  return (
    <ComboboxProvider>
      <div className="grid grid-cols-[minmax(0,16rem)] gap-2">
        <ComboboxLabel>Your favorite fruit</ComboboxLabel>
        <ComboboxInput autoComplete="none" placeholder="e.g., Lemon" />
      </div>
      <ComboboxPopover
        portal
        sameWidth
        gutter={8}
        shift="content"
        {...comboboxPopover.jsx()}
      >
        <ComboboxGroup {...comboboxGroup.jsx()}>
          <ComboboxGroupLabel {...comboboxGroupLabel.jsx()}>
            Citrus
          </ComboboxGroupLabel>
          <ComboboxItem
            value="Lemon"
            {...comboboxItem.jsx({ $hoverOffset: true })}
          />
          <ComboboxItem
            value="Orange"
            {...comboboxItem.jsx({ $hoverOffset: true })}
          />
        </ComboboxGroup>
        <ComboboxGroup {...comboboxGroup.jsx()}>
          <ComboboxGroupLabel {...comboboxGroupLabel.jsx()}>
            Berries
          </ComboboxGroupLabel>
          <ComboboxItem
            value="Blueberry"
            {...comboboxItem.jsx({ $hoverOffset: true })}
          />
          <ComboboxItem
            value="Strawberry"
            {...comboboxItem.jsx({ $hoverOffset: true })}
          />
        </ComboboxGroup>
      </ComboboxPopover>
    </ComboboxProvider>
  );
}

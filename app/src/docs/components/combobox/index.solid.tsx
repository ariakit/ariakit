import {
  Combobox,
  ComboboxItem,
  ComboboxLabel,
  ComboboxPopover,
  ComboboxProvider,
} from "@ariakit/solid";
import {
  comboboxInput,
  comboboxItem,
  comboboxLabel,
  comboboxPopover,
} from "@ariakit/ui/styles/combobox";

export default function Example() {
  return (
    <ComboboxProvider>
      <div class="grid w-64 max-w-full gap-2">
        <ComboboxLabel {...comboboxLabel.html()}>
          Your favorite fruit
        </ComboboxLabel>
        <Combobox
          autoComplete="none"
          placeholder="e.g., Apple"
          {...comboboxInput.html()}
        />
      </div>
      <ComboboxPopover portal sameWidth gutter={8} {...comboboxPopover.html()}>
        <ComboboxItem
          value="Apple"
          {...comboboxItem.html({ $hoverOffset: true })}
        />
        <ComboboxItem
          value="Grape"
          {...comboboxItem.html({ $hoverOffset: true })}
        />
        <ComboboxItem
          value="Orange"
          {...comboboxItem.html({ $hoverOffset: true })}
        />
        <ComboboxItem
          value="Strawberry"
          {...comboboxItem.html({ $hoverOffset: true })}
        />
        <ComboboxItem
          value="Watermelon"
          {...comboboxItem.html({ $hoverOffset: true })}
        />
      </ComboboxPopover>
    </ComboboxProvider>
  );
}

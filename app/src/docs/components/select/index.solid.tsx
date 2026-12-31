import {
  ComboboxItem,
  ComboboxItemCheck,
  ComboboxPopover,
  ComboboxProvider,
  ComboboxSelect,
  ComboboxSelectArrow,
  ComboboxSelectedValue,
  ComboboxSelectLabel,
} from "@ariakit/solid";
import {
  comboboxField,
  comboboxItem,
  comboboxItemCheck,
  comboboxPopover,
  comboboxSelect,
  comboboxSelectArrow,
  comboboxSelectLabel,
} from "@ariakit/ui/styles/combobox";

const seats = [
  { value: "Window" },
  { value: "Middle", disabled: true },
  { value: "Aisle" },
];

export default function Example() {
  return (
    <ComboboxProvider defaultSelectedValue="Window">
      <div {...comboboxField.html({ class: "w-56 max-w-full" })}>
        <ComboboxSelectLabel {...comboboxSelectLabel.html()}>
          Seat preference
        </ComboboxSelectLabel>
        <ComboboxSelect {...comboboxSelect.html({ $kind: "field" })}>
          <ComboboxSelectedValue />
          <ComboboxSelectArrow {...comboboxSelectArrow.html()} />
        </ComboboxSelect>
        <ComboboxPopover gutter={4} sameWidth {...comboboxPopover.html()}>
          {seats.map(({ value, disabled }) => (
            <ComboboxItem
              value={value}
              disabled={disabled}
              {...comboboxItem.html({ $disabled: disabled })}
            >
              <ComboboxItemCheck {...comboboxItemCheck.html()} />
              {value}
            </ComboboxItem>
          ))}
        </ComboboxPopover>
      </div>
    </ComboboxProvider>
  );
}

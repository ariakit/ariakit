import {
  ComboboxItem,
  ComboboxItemCheck,
  ComboboxPopover,
  ComboboxProvider,
  ComboboxSelect,
  ComboboxSelectArrow,
  ComboboxSelectedValue,
  ComboboxSelectLabel,
} from "@ariakit/react";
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
      <div {...comboboxField.jsx({ className: "w-56 max-w-full" })}>
        <ComboboxSelectLabel {...comboboxSelectLabel.jsx()}>
          Seat preference
        </ComboboxSelectLabel>
        <ComboboxSelect {...comboboxSelect.jsx({ $kind: "field" })}>
          <ComboboxSelectedValue />
          <ComboboxSelectArrow {...comboboxSelectArrow.jsx()} />
        </ComboboxSelect>
        <ComboboxPopover gutter={4} sameWidth {...comboboxPopover.jsx()}>
          {seats.map(({ value, disabled }) => (
            <ComboboxItem
              key={value}
              value={value}
              disabled={disabled}
              {...comboboxItem.jsx({ $disabled: disabled })}
            >
              <ComboboxItemCheck {...comboboxItemCheck.jsx()} />
              {value}
            </ComboboxItem>
          ))}
        </ComboboxPopover>
      </div>
    </ComboboxProvider>
  );
}

import * as ak from "@ariakit/react";
import {
  comboboxField,
  comboboxItem,
  comboboxPopover,
  comboboxSelect,
  comboboxSelectArrow,
  comboboxSelectLabel,
} from "@ariakit/ui/styles/combobox";

export type SelectComponent = "ComboboxSelect" | "Select";

interface SelectFieldProps<T extends string | string[]> {
  component: SelectComponent;
  label: string;
  name?: string;
  items: string[];
  value?: T;
  setValue?: (value: T) => void;
  defaultValue?: T;
}

const arrowProps = {
  ...comboboxSelectArrow.jsx(),
  // Let the style recipe size the arrow.
  style: { width: undefined, height: undefined },
};

function renderValue(value: string | readonly string[]) {
  const values = typeof value === "string" ? [value] : value;
  return values.filter(Boolean).join(", ") || "None";
}

/** Renders the same field with `ComboboxSelect` or the legacy `Select`. */
export function SelectField<T extends string | string[]>({
  component,
  label,
  name,
  items,
  value,
  setValue,
  defaultValue,
}: SelectFieldProps<T>) {
  if (component === "Select") {
    return (
      <div {...comboboxField.jsx()}>
        <ak.SelectProvider
          value={value}
          setValue={setValue}
          defaultValue={defaultValue}
        >
          <ak.SelectLabel {...comboboxSelectLabel.jsx()}>
            {label}
          </ak.SelectLabel>
          <ak.Select name={name} {...comboboxSelect.jsx({ $kind: "field" })}>
            <ak.SelectValue>{renderValue}</ak.SelectValue>
            <ak.SelectArrow {...arrowProps} />
          </ak.Select>
          <ak.SelectPopover sameWidth {...comboboxPopover.jsx()}>
            {items.map((item) => (
              <ak.SelectItem key={item} value={item} {...comboboxItem.jsx()}>
                {renderValue(item)}
              </ak.SelectItem>
            ))}
          </ak.SelectPopover>
        </ak.SelectProvider>
      </div>
    );
  }
  return (
    <div {...comboboxField.jsx()}>
      <ak.ComboboxProvider
        selectedValue={value}
        setSelectedValue={setValue}
        defaultSelectedValue={defaultValue}
      >
        <ak.ComboboxSelectLabel {...comboboxSelectLabel.jsx()}>
          {label}
        </ak.ComboboxSelectLabel>
        <ak.ComboboxSelect
          name={name}
          {...comboboxSelect.jsx({ $kind: "field" })}
        >
          <ak.ComboboxSelectedValue>{renderValue}</ak.ComboboxSelectedValue>
          <ak.ComboboxSelectArrow {...arrowProps} />
        </ak.ComboboxSelect>
        <ak.ComboboxPopover sameWidth {...comboboxPopover.jsx()}>
          {items.map((item) => (
            <ak.ComboboxItem key={item} value={item} {...comboboxItem.jsx()}>
              {renderValue(item)}
            </ak.ComboboxItem>
          ))}
        </ak.ComboboxPopover>
      </ak.ComboboxProvider>
    </div>
  );
}

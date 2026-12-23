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
  name: string;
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
  return typeof value === "string" ? value : value.join(", ");
}

// TODO: Remove this and pass `name` to the select when the issue is fixed. A
// form reset doesn't change the value of a hidden input. The value components
// need an empty array as `fallback`, so that an empty selection submits
// nothing.
// https://github.com/ariakit/ariakit/issues/9024
function renderHiddenInputs(name: string, value: string | readonly string[]) {
  const values = typeof value === "string" ? [value] : value;
  return values.map((value) => (
    <input key={value} type="hidden" name={name} value={value} />
  ));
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
          <ak.SelectValue fallback={[]}>
            {(value) => renderHiddenInputs(name, value)}
          </ak.SelectValue>
          <ak.Select {...comboboxSelect.jsx()}>
            <ak.SelectValue>{renderValue}</ak.SelectValue>
            <ak.SelectArrow {...arrowProps} />
          </ak.Select>
          <ak.SelectPopover sameWidth {...comboboxPopover.jsx()}>
            {items.map((item) => (
              <ak.SelectItem key={item} value={item} {...comboboxItem.jsx()} />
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
        <ak.ComboboxSelectedValue fallback={[]}>
          {(value) => renderHiddenInputs(name, value)}
        </ak.ComboboxSelectedValue>
        <ak.ComboboxSelect {...comboboxSelect.jsx()}>
          <ak.ComboboxSelectedValue>{renderValue}</ak.ComboboxSelectedValue>
          <ak.ComboboxSelectArrow {...arrowProps} />
        </ak.ComboboxSelect>
        <ak.ComboboxPopover sameWidth {...comboboxPopover.jsx()}>
          {items.map((item) => (
            <ak.ComboboxItem key={item} value={item} {...comboboxItem.jsx()} />
          ))}
        </ak.ComboboxPopover>
      </ak.ComboboxProvider>
    </div>
  );
}

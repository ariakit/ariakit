import * as ak from "@ariakit/solid";
import {
  comboboxField,
  comboboxItem,
  comboboxPopover,
  comboboxSelect,
  comboboxSelectArrow,
  comboboxSelectLabel,
} from "@ariakit/ui/styles/combobox";
import { For } from "solid-js";

export type SelectComponent = "ComboboxSelect" | "Select";

interface SelectFieldProps<T extends string | string[]> {
  component: SelectComponent;
  label: string;
  name?: string;
  items: string[];
  value?: ak.SelectStoreState<T>["value"];
  setValue?: ak.SelectProviderProps<T>["setValue"];
  defaultValue?: ak.SelectStoreState<T>["value"];
}

const arrowProps = {
  ...comboboxSelectArrow.html(),
  // Let the style recipe size the arrow.
  style: { width: undefined, height: undefined },
};

function renderValue(value: string | readonly string[]) {
  const values = typeof value === "string" ? [value] : value;
  return values.filter(Boolean).join(", ") || "None";
}

/** Renders the same field with `ComboboxSelect` or the legacy `Select`. */
export function SelectField<T extends string | string[]>(
  props: SelectFieldProps<T>,
) {
  if (props.component === "Select") {
    return (
      <div {...comboboxField.html()}>
        <ak.SelectProvider<T>
          value={props.value}
          setValue={props.setValue}
          defaultValue={props.defaultValue}
        >
          <ak.SelectLabel {...comboboxSelectLabel.html()}>
            {props.label}
          </ak.SelectLabel>
          <ak.Select
            name={props.name}
            {...comboboxSelect.html({ $kind: "field" })}
          >
            <ak.SelectValue>{renderValue}</ak.SelectValue>
            <ak.SelectArrow {...arrowProps} />
          </ak.Select>
          <ak.SelectPopover sameWidth {...comboboxPopover.html()}>
            <For each={props.items}>
              {(item) => (
                <ak.SelectItem value={item} {...comboboxItem.html()}>
                  {renderValue(item)}
                </ak.SelectItem>
              )}
            </For>
          </ak.SelectPopover>
        </ak.SelectProvider>
      </div>
    );
  }
  return (
    <div {...comboboxField.html()}>
      <ak.ComboboxProvider<T>
        selectedValue={props.value}
        setSelectedValue={props.setValue}
        defaultSelectedValue={props.defaultValue}
      >
        <ak.ComboboxSelectLabel {...comboboxSelectLabel.html()}>
          {props.label}
        </ak.ComboboxSelectLabel>
        <ak.ComboboxSelect
          name={props.name}
          {...comboboxSelect.html({ $kind: "field" })}
        >
          <ak.ComboboxSelectedValue>{renderValue}</ak.ComboboxSelectedValue>
          <ak.ComboboxSelectArrow {...arrowProps} />
        </ak.ComboboxSelect>
        <ak.ComboboxPopover sameWidth {...comboboxPopover.html()}>
          <For each={props.items}>
            {(item) => (
              <ak.ComboboxItem value={item} {...comboboxItem.html()}>
                {renderValue(item)}
              </ak.ComboboxItem>
            )}
          </For>
        </ak.ComboboxPopover>
      </ak.ComboboxProvider>
    </div>
  );
}

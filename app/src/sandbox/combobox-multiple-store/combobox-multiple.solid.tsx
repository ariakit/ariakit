import * as Ariakit from "@ariakit/solid";
import type { JSX } from "@solidjs/web";
import { omit } from "solid-js";

export interface ComboboxProps extends Omit<Ariakit.ComboboxProps, "onChange"> {
  label?: string;
  value?: string;
  onChange?: (value: string) => void;
  defaultValue?: string;
  values?: string[];
  onValuesChange?: (values: string[]) => void;
  defaultValues?: string[];
}

export function Combobox(props: ComboboxProps) {
  const comboboxProps = omit(
    props,
    "label",
    "defaultValue",
    "value",
    "onChange",
    "defaultValues",
    "values",
    "onValuesChange",
    "children",
  );
  const combobox = Ariakit.createComboboxStore<string[]>({
    get value() {
      return props.value;
    },
    get setValue() {
      return props.onChange;
    },
    defaultValue: props.defaultValue,
    get selectedValue() {
      return props.values;
    },
    get setSelectedValue() {
      return props.onValuesChange;
    },
    defaultSelectedValue: props.defaultValues ?? [],
  });
  return (
    <>
      {props.label && (
        <Ariakit.ComboboxLabel store={combobox} class="label">
          {props.label}
        </Ariakit.ComboboxLabel>
      )}
      <Ariakit.Combobox store={combobox} class="combobox" {...comboboxProps} />
      <Ariakit.ComboboxPopover
        store={combobox}
        sameWidth
        gutter={8}
        class="popover"
      >
        <Ariakit.ComboboxList store={combobox}>
          {props.children}
        </Ariakit.ComboboxList>
      </Ariakit.ComboboxPopover>
    </>
  );
}

export type ComboboxItemProps = JSX.IntrinsicElements["div"] & {
  value?: string;
};

export function ComboboxItem(props: ComboboxItemProps) {
  return (
    <Ariakit.ComboboxItem class="combobox-item" {...props}>
      <Ariakit.ComboboxItemCheck />
      {props.children || props.value}
    </Ariakit.ComboboxItem>
  );
}

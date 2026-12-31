import * as Ariakit from "@ariakit/solid";
import { cx } from "clava";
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
  return (
    <Ariakit.ComboboxProvider<string[]>
      value={props.value}
      setValue={props.onChange}
      defaultValue={props.defaultValue}
      selectedValue={props.values}
      setSelectedValue={props.onValuesChange}
      defaultSelectedValue={props.defaultValues ?? []}
    >
      {props.label && (
        <Ariakit.ComboboxLabel class="label">
          {props.label}
        </Ariakit.ComboboxLabel>
      )}
      <Ariakit.Combobox
        {...comboboxProps}
        class={cx("combobox", comboboxProps.class)}
      />
      <Ariakit.ComboboxPopover
        sameWidth
        gutter={8}
        class="popover"
        render={(props) => <Ariakit.ComboboxList {...props} />}
      >
        {props.children}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

export interface ComboboxItemProps extends Ariakit.ComboboxItemProps {}

export function ComboboxItem(props: ComboboxItemProps) {
  return (
    <Ariakit.ComboboxItem {...props} class={cx("combobox-item", props.class)}>
      <Ariakit.ComboboxItemCheck />
      {props.children || props.value}
    </Ariakit.ComboboxItem>
  );
}

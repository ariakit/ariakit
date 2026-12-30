import * as Ariakit from "@ariakit/solid";
import type { JSX } from "@solidjs/web";
import { clsx } from "clsx";
import { omit } from "solid-js";

export interface ComboboxProps extends Omit<Ariakit.ComboboxProps, "onChange"> {
  value?: string;
  onChange?: (value: string) => void;
}

export function Combobox(props: ComboboxProps) {
  return (
    <Ariakit.ComboboxProvider
      inputValue={props.value}
      setInputValue={props.onChange}
    >
      <Ariakit.Combobox
        {...omit(props, "value", "onChange", "children")}
        class={clsx("combobox", props.class)}
      />
      <Ariakit.ComboboxPopover portal sameWidth gutter={4} class="popover">
        {props.children}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

export interface ComboboxGroupProps extends Ariakit.ComboboxGroupProps {
  label?: JSX.Element;
  children?: JSX.Element;
}

export function ComboboxGroup(props: ComboboxGroupProps) {
  return (
    <Ariakit.ComboboxGroup
      {...omit(props, "label", "children")}
      class={clsx("group", props.class)}
    >
      {props.label && (
        <Ariakit.ComboboxGroupLabel class="group-label">
          {props.label}
        </Ariakit.ComboboxGroupLabel>
      )}
      {props.children}
    </Ariakit.ComboboxGroup>
  );
}

export interface ComboboxItemProps extends Ariakit.ComboboxItemProps {}

export function ComboboxItem(props: ComboboxItemProps) {
  return (
    <Ariakit.ComboboxItem
      focusOnHover
      {...props}
      class={clsx("combobox-item", props.class)}
    />
  );
}

export interface ComboboxSeparatorProps
  extends Ariakit.ComboboxSeparatorProps {}

export function ComboboxSeparator(props: ComboboxSeparatorProps) {
  return (
    <Ariakit.ComboboxSeparator
      {...props}
      class={clsx("separator", props.class)}
    />
  );
}

import * as Ariakit from "@ariakit/solid";
import type { JSX } from "@solidjs/web";
import { cx } from "clava";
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
        class={cx("combobox", props.class)}
      />
      <Ariakit.ComboboxPopover
        portal
        sameWidth
        gutter={4}
        class="relative z-50 flex max-h-[min(var(--popover-available-height,300px),300px)] flex-col overflow-auto overscroll-contain rounded-lg border border-solid border-gray-250 bg-white p-2 text-black shadow-lg outline-none dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:shadow-lg-dark"
      >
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
      class={cx("group", props.class)}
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
      class={cx(
        "flex cursor-default scroll-m-2 items-center gap-2 rounded p-2 outline-none hover:bg-blue-200/40 data-active-item:bg-blue-600 data-active-item:text-white dark:hover:bg-blue-600/25 dark:data-active-item:bg-blue-600",
        props.class,
      )}
    />
  );
}

export interface ComboboxSeparatorProps
  extends Ariakit.ComboboxSeparatorProps {}

export function ComboboxSeparator(props: ComboboxSeparatorProps) {
  return (
    <Ariakit.ComboboxSeparator
      {...props}
      class={cx("separator", props.class)}
    />
  );
}

import type { JSX } from "@solidjs/web";
import { cx } from "clava";
import { omit } from "solid-js";
import * as Ariakit from "./ariakit-experimental.solid.ts";

export interface TagFieldProps extends Ariakit.TagControlProps {
  label?: JSX.Element;
  value?: Ariakit.TagProviderProps["value"];
  setValue?: Ariakit.TagProviderProps["setValue"];
  values?: Ariakit.TagProviderProps["values"];
  setValues?: Ariakit.TagProviderProps["setValues"];
}

export function TagField(props: TagFieldProps) {
  const rest = omit(props, "label", "value", "setValue", "values", "setValues");

  return (
    <Ariakit.TagProvider
      value={props.value}
      setValue={props.setValue}
      values={props.values}
      setValues={props.setValues}
    >
      <Ariakit.TagLabel class="ak-tag-list-label">
        {props.label}
      </Ariakit.TagLabel>
      <Ariakit.TagControl
        {...rest}
        class={cx("ak-tag-list ak-input ak-focusable", props.class)}
      />
    </Ariakit.TagProvider>
  );
}

export function TagList(props: Ariakit.TagListProps) {
  return <Ariakit.TagList style={{ display: "contents" }} {...props} />;
}

export function Tag(props: Ariakit.TagProps) {
  return (
    <Ariakit.Tag {...props} class={cx("ak-tag", props.class)}>
      {props.children}
      <Ariakit.TagRemove class="ak-tag-remove" />
    </Ariakit.Tag>
  );
}

export function TagInput(props: Ariakit.TagInputProps) {
  const rest = omit(props, "children");

  return (
    <Ariakit.ComboboxProvider>
      <Ariakit.Combobox
        autoSelect
        showMinLength={1}
        showOnKeyPress
        autoComplete="both"
        render={(input) => (
          <Ariakit.TagInput
            {...rest}
            {...input}
            disabled={input.disabled === "" || input.disabled}
            class={cx("ak-tag-input", props.class)}
          />
        )}
      />
      <Ariakit.ComboboxPopover
        class="ak-popover ak-popup ak-elevation-1"
        flip={false}
        gutter={12}
        shift={-4}
        unmountOnHide
      >
        {props.children}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

export interface TagOptionProps extends Ariakit.ComboboxItemProps {
  value: string;
}

export function TagOption(props: TagOptionProps) {
  const combobox = Ariakit.useComboboxContext()!;

  return (
    <Ariakit.ComboboxItem
      focusOnHover
      blurOnHoverEnd={false}
      selectValueOnClick={() => {
        // Keep the popover open when deselecting.
        const { selectedValue } = combobox.getState();
        if (!selectedValue.includes(props.value)) {
          combobox.hide();
        }
        return true;
      }}
      {...props}
      class={cx("ak-combobox-item", props.class)}
    >
      {props.children}
      <Ariakit.ComboboxItemCheck />
    </Ariakit.ComboboxItem>
  );
}

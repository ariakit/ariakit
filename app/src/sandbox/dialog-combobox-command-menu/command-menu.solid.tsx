/**
 * @license
 * This file is part of Ariakit Plus. For the full license, see
 * https://ariakit.com/plus/license
 */
import * as Ariakit from "@ariakit/solid";
import type { JSX } from "@solidjs/web";
import { cx } from "clava";
import { omit } from "solid-js";

export interface CommandMenuProps extends Ariakit.DialogProps {
  open?: Ariakit.DialogStoreProps["open"];
  onOpenChange?: Ariakit.DialogStoreProps["setOpen"];
  onSearch?: Ariakit.ComboboxProviderProps["setInputValue"];
}

export function CommandMenu(props: CommandMenuProps) {
  const rest = omit(props, "open", "onOpenChange", "onSearch", "children");
  const dialog = Ariakit.createDialogStore({
    get open() {
      return props.open;
    },
    get setOpen() {
      return props.onOpenChange;
    },
  });

  return (
    <Ariakit.Dialog
      unmountOnHide
      backdrop={(attrs) => (
        <div
          {...attrs}
          class="fixed inset-0 z-40 opacity-0 transition-opacity data-enter:opacity-100"
        />
      )}
      {...rest}
      store={dialog}
      style={{
        opacity: 1,
        transition: "opacity 150ms",
        ...(typeof props.style === "object" && props.style),
      }}
      class={cx(
        "fixed inset-x-4 top-12 z-50 mx-auto max-w-lg opacity-0 transition-opacity data-enter:opacity-100",
        props.class,
      )}
    >
      <Ariakit.ComboboxProvider
        disclosure={dialog}
        focusLoop={false}
        compositeElementInFocusOrder={false}
        resetValueOnHide
        setInputValue={props.onSearch}
      >
        {props.children}
      </Ariakit.ComboboxProvider>
    </Ariakit.Dialog>
  );
}

export interface CommandMenuInputProps extends Ariakit.ComboboxProps {}

export function CommandMenuInput(props: CommandMenuInputProps) {
  return (
    <div class="combobox-wrapper">
      <Ariakit.Combobox
        autoSelect="always"
        {...props}
        class={cx("combobox", props.class)}
      />
      <Ariakit.DialogDismiss class="button secondary escape">
        Esc
      </Ariakit.DialogDismiss>
    </div>
  );
}

export interface CommandMenuListProps extends Ariakit.ComboboxListProps {}

export function CommandMenuList(props: CommandMenuListProps) {
  return (
    <Ariakit.ComboboxList
      {...props}
      class={cx(
        "list max-h-[60vh] overflow-auto [&_svg]:inline-block [&_svg]:size-4",
        props.class,
      )}
    />
  );
}

export interface CommandMenuGroupProps extends Ariakit.ComboboxGroupProps {
  label?: JSX.Element;
}

export function CommandMenuGroup(props: CommandMenuGroupProps) {
  const rest = omit(props, "label");

  return (
    <Ariakit.ComboboxGroup {...rest} class={cx("group", props.class)}>
      {props.label && (
        <Ariakit.ComboboxGroupLabel class="group-label">
          {props.label}
        </Ariakit.ComboboxGroupLabel>
      )}
      {props.children}
    </Ariakit.ComboboxGroup>
  );
}

export interface CommandMenuItemProps extends Ariakit.ComboboxItemProps {}

export function CommandMenuItem(props: CommandMenuItemProps) {
  return (
    <Ariakit.ComboboxItem
      hideOnClick
      focusOnHover
      blurOnHoverEnd={false}
      {...props}
      class={cx("list-item", props.class)}
    />
  );
}

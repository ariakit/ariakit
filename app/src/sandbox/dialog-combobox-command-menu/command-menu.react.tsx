/**
 * @license
 * This file is part of Ariakit Plus. For the full license, see
 * https://ariakit.com/plus/license
 */
import * as Ariakit from "@ariakit/react";
import { cx } from "clava";
import type { ReactNode } from "react";
import { forwardRef, startTransition, version } from "react";

export interface CommandMenuProps extends Ariakit.DialogProps {
  open?: Ariakit.DialogStoreProps["open"];
  onOpenChange?: Ariakit.DialogStoreProps["setOpen"];
  onSearch?: Ariakit.ComboboxProviderProps["setValue"];
}

export const CommandMenu = forwardRef<HTMLDivElement, CommandMenuProps>(
  function CommandMenu({ open, onOpenChange, onSearch, ...props }, ref) {
    const dialog = Ariakit.useDialogStore({ open, setOpen: onOpenChange });
    return (
      <Ariakit.Dialog
        ref={ref}
        unmountOnHide
        backdrop={
          <div className="fixed inset-0 z-40 opacity-0 transition-opacity data-enter:opacity-100" />
        }
        {...props}
        store={dialog}
        style={{ opacity: 1, transition: "opacity 150ms", ...props.style }}
        className={cx(
          "fixed inset-x-4 top-12 z-50 mx-auto max-w-lg opacity-0 transition-opacity data-enter:opacity-100",
          props.className,
        )}
      >
        <Ariakit.ComboboxProvider
          disclosure={dialog}
          focusLoop={false}
          compositeElementInFocusOrder={false}
          resetValueOnHide
          setValue={(value) => {
            startTransition(() => {
              onSearch?.(value);
            });
          }}
        >
          {props.children}
        </Ariakit.ComboboxProvider>
      </Ariakit.Dialog>
    );
  },
);

export interface CommandMenuInputProps extends Ariakit.ComboboxProps {}

export const CommandMenuInput = forwardRef<
  HTMLInputElement,
  CommandMenuInputProps
>(function CommandMenuInput(props, ref) {
  return (
    <div className="combobox-wrapper">
      <Ariakit.Combobox
        ref={ref}
        // React 18 registers the options before the dialog moves focus. On
        // newer React versions the dialog must focus the input itself.
        render={version.startsWith("18.") ? <input autoFocus /> : undefined}
        autoSelect="always"
        {...props}
        className={cx("combobox", props.className)}
      />
      <Ariakit.DialogDismiss className="button secondary escape">
        Esc
      </Ariakit.DialogDismiss>
    </div>
  );
});

export interface CommandMenuListProps extends Ariakit.ComboboxListProps {}

export const CommandMenuList = forwardRef<HTMLDivElement, CommandMenuListProps>(
  function CommandMenuList(props, ref) {
    return (
      <Ariakit.ComboboxList
        ref={ref}
        {...props}
        className={cx(
          "list max-h-[60vh] overflow-auto [&_svg]:inline-block [&_svg]:size-4",
          props.className,
        )}
      />
    );
  },
);

export interface CommandMenuGroupProps extends Ariakit.ComboboxGroupProps {
  label?: ReactNode;
}

export const CommandMenuGroup = forwardRef<
  HTMLDivElement,
  CommandMenuGroupProps
>(function CommandMenuGroup({ label, ...props }, ref) {
  return (
    <Ariakit.ComboboxGroup
      ref={ref}
      {...props}
      className={cx("group", props.className)}
    >
      {label && (
        <Ariakit.ComboboxGroupLabel className="group-label">
          {label}
        </Ariakit.ComboboxGroupLabel>
      )}
      {props.children}
    </Ariakit.ComboboxGroup>
  );
});

export interface CommandMenuItemProps extends Ariakit.ComboboxItemProps {}

export const CommandMenuItem = forwardRef<HTMLDivElement, CommandMenuItemProps>(
  function CommandMenuItem(props, ref) {
    return (
      <Ariakit.ComboboxItem
        ref={ref}
        hideOnClick
        focusOnHover
        blurOnHoverEnd={false}
        {...props}
        className={cx("list-item", props.className)}
      />
    );
  },
);

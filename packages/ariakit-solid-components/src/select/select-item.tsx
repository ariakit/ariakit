import { useStoreState } from "@ariakit/solid-store";
import { callEvent, createInstance } from "@ariakit/solid-utils";
import type { Props, WrapInstance } from "@ariakit/solid-utils";
import {
  disabledFromProps,
  getItemRoleByPopupRole,
  invariant,
  isDownloading,
  isFalsyBooleanCallback,
  isOpeningInNewTab,
} from "@ariakit/utils";
import type { BooleanOrCallback } from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { createMemo, createUniqueId, merge, omit } from "solid-js";
import type { CompositeHoverOptions } from "../composite/composite-hover.tsx";
import { useCompositeHover } from "../composite/composite-hover.tsx";
import type { CompositeItemOptions } from "../composite/composite-item.tsx";
import { useCompositeItem } from "../composite/composite-item.tsx";
import { useSelectListRole } from "./__list-role.ts";
import {
  SelectItemCheckedContext,
  useSelectScopedContext,
} from "./select-context.tsx";
import type { SelectStore } from "./select-store.ts";

const TagName = "div";
type TagName = typeof TagName;
type ClickHandler = JSX.EventHandler<HTMLDivElement, MouseEvent>;

export function useSelectItem<T extends ValidComponent = TagName>(
  props?: SelectItemProps<T>,
): Props<T>;
export function useSelectItem(props: SelectItemProps = {}) {
  const context = useSelectScopedContext();

  const store = () => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "SelectItem must be wrapped in a SelectList or SelectPopover component.",
    );

    return store;
  };

  const fallback = createUniqueId();
  const id = () => props.id || fallback;
  const role = useSelectListRole(store);

  const selected = useStoreState(store, ["value"], ({ value }) => {
    if (props.value == null) return;
    return Array.isArray(value)
      ? value.includes(props.value)
      : value === props.value;
  });

  const checked = () => selected() ?? false;
  const autoFocus = useStoreState(
    store,
    ["value", "activeId", "items"],
    ({ value, activeId }) => {
      if (props.autoFocus != null) {
        return props.autoFocus;
      }
      if (props.autofocus != null) {
        return props.autofocus !== false;
      }
      if (props.value == null) return false;
      if (activeId !== id() && store().item(activeId)) return false;

      return Array.isArray(value)
        ? value[value.length - 1] === props.value
        : value === props.value;
    },
  );

  const virtualFocus = useStoreState(() => store().combobox, "virtualFocus");

  const getItem: NonNullable<CompositeItemOptions["getItem"]> = (item) => {
    const next = {
      ...item,
      value: disabledFromProps(props) ? undefined : props.value,
    };

    return props.getItem ? props.getItem(next) : next;
  };

  const onClick: ClickHandler = (event) => {
    callEvent(props.onClick, event);
    if (event.defaultPrevented) return;
    if (isDownloading(event)) return;
    if (isOpeningInNewTab(event)) return;

    const select = store();
    const value = props.value;
    const hide =
      props.hideOnClick ??
      (value != null && !Array.isArray(select.getState().value));
    if (
      !isFalsyBooleanCallback(props.setValueOnClick ?? value != null, event) &&
      value != null
    ) {
      select.setValue((previous) => {
        if (!Array.isArray(previous)) {
          return value;
        }
        if (previous.includes(value)) {
          return previous.filter((v) => v !== value);
        }

        return [...previous, value];
      });
    }
    if (!isFalsyBooleanCallback(hide, event)) {
      select.hide();
    }
  };

  const wrapInstance: WrapInstance = (render) => (
    <SelectItemCheckedContext value={checked}>
      {props.wrapInstance ? props.wrapInstance(render) : render()}
    </SelectItemCheckedContext>
  );

  const rest = omit(
    props,
    "value",
    "hideOnClick",
    "setValueOnClick",
    "focusOnHover",
    "blurOnHoverEnd",
  );

  const itemRole = createMemo(
    () => getItemRoleByPopupRole(role()) as SelectItemProps["role"],
  );

  const item = useCompositeItem<TagName>(
    merge(rest, {
      get store() {
        return store();
      },
      get role() {
        return props.role ?? itemRole();
      },
      get id() {
        return id();
      },
      get "aria-selected"() {
        return (
          props["aria-selected"] ??
          (selected() == null ? undefined : selected() ? "true" : "false")
        );
      },
      get children() {
        return props.children ?? props.value;
      },
      get preventScrollOnKeyDown() {
        return props.preventScrollOnKeyDown ?? true;
      },
      // A remounted option must not take focus from an iOS search input. Keep
      // the marker so the popup can still choose its initial focus.
      get autoFocus() {
        return virtualFocus() === false ? false : autoFocus();
      },
      get "data-autofocus"() {
        return autoFocus() ? "true" : undefined;
      },
      getItem,
      onClick,
      wrapInstance,
    }),
  );

  return useCompositeHover<TagName>(
    merge(item, {
      get store() {
        return store();
      },
      get blurOnHoverEnd() {
        return props.blurOnHoverEnd;
      },
      focusOnHover(
        event: Parameters<JSX.EventHandler<HTMLElement, MouseEvent>>[0],
      ) {
        if (!store().getState().open) return false;
        if (isFalsyBooleanCallback(props.focusOnHover, event)) return false;
        // The callback may have closed the popup.
        return store().getState().open;
      },
    }),
  );
}

/** Selects a value or toggles it in a multiple selection. */
export function SelectItem<T extends ValidComponent = TagName>(
  props: SelectItemProps<T>,
) {
  return createInstance(TagName, useSelectItem(props as SelectItemProps));
}

export interface SelectItemOptions<T extends ValidComponent = TagName>
  extends CompositeItemOptions<T>, CompositeHoverOptions<T> {
  store?: SelectStore;
  /** Omit for an action that participates in navigation without selecting. */
  value?: string;
  /** Defaults to true for single-select items with a value. */
  hideOnClick?: BooleanOrCallback<Parameters<ClickHandler>[0]>;
  /** Set to false to leave the selection unchanged. */
  setValueOnClick?: BooleanOrCallback<Parameters<ClickHandler>[0]>;
}

export type SelectItemProps<T extends ValidComponent = TagName> = Props<
  T,
  SelectItemOptions<T>
>;

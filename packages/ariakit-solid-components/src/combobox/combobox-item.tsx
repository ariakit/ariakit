import { useStoreState } from "@ariakit/solid-store";
import { createInstance, callEvent } from "@ariakit/solid-utils";
import type { Props, WrapInstance } from "@ariakit/solid-utils";
import {
  disabledFromProps,
  getItemRoleByPopupRole,
  getPopupItemRole,
  hasFocus,
  isTextField,
  isDownloading,
  isOpeningInNewTab,
  isApple,
  isFalsyBooleanCallback,
  getWindow,
} from "@ariakit/utils";
import type { BooleanOrCallback } from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { createMemo, merge, omit, useContext } from "solid-js";
import type { CompositeHoverOptions } from "../composite/composite-hover.tsx";
import { useCompositeHover } from "../composite/composite-hover.tsx";
import type { CompositeItemOptions } from "../composite/composite-item.tsx";
import { useCompositeItem } from "../composite/composite-item.tsx";
import { getScrollItemIntoView } from "./__utils.ts";
import {
  ComboboxItemCheckedContext,
  ComboboxItemValueContext,
  ComboboxListRoleContext,
  useComboboxScopedContext,
  useComboboxStoreSource,
} from "./combobox-context.tsx";
import type { ComboboxStore } from "./combobox-store.ts";
const TagName = "div";
type TagName = typeof TagName;
type ClickEvent = Parameters<JSX.EventHandler<HTMLElement, MouseEvent>>[0];
function isSelected(
  storeValue?: string | readonly string[],
  itemValue?: string,
) {
  if (itemValue == null) return;
  if (storeValue == null) return false;

  if (Array.isArray(storeValue)) {
    return storeValue.includes(itemValue);
  }
  return storeValue === itemValue;
}

export function useComboboxItem<T extends ValidComponent = TagName>(
  props?: ComboboxItemProps<T>,
): Props<T>;
export function useComboboxItem(props: ComboboxItemProps = {}) {
  const store = useComboboxStoreSource(
    props,
    "ComboboxItem",
    useComboboxScopedContext(),
  );

  const list = useContext(ComboboxListRoleContext);
  const value = () => props.value;
  const selected = useStoreState(store, ["selectedValue"], (state) =>
    isSelected(state.selectedValue, value()),
  );
  const checked = () => selected() ?? false;
  const multiple = useStoreState(store, ["selectedValue"], (state) =>
    Array.isArray(state.selectedValue),
  );

  const selectMode = useStoreState(
    store,
    ["selectElement"],
    (state) => !!state.selectElement,
  );

  const autoFocus = useStoreState(
    store,
    ["selectedValue", "selectElement"],
    (state) => {
      if (!state.selectElement) return false;
      if (value() == null) return false;
      const selected = state.selectedValue;
      return (Array.isArray(selected) ? selected.at(-1) : selected) === value();
    },
  );

  const content = useStoreState(
    () => (list?.store === store() ? undefined : store()),
    "contentElement",
  );

  const role = createMemo(() =>
    list?.store === store()
      ? (getItemRoleByPopupRole(list.role) ?? "option")
      : getPopupItemRole(content(), "option"),
  );

  const onClick: JSX.EventHandler<HTMLDivElement, MouseEvent> = (event) => {
    callEvent(props.onClick, event);
    if (event.defaultPrevented) return;
    if (isDownloading(event)) return;
    if (isOpeningInNewTab(event)) return;

    const current = store();
    const value = props.value;
    const multi = Array.isArray(current.getState().selectedValue);
    const setValue =
      props.setValueOnClick ?? (!current.getState().selectElement && !multi);
    if (value != null) {
      if (!isFalsyBooleanCallback(props.selectValueOnClick, event)) {
        if (
          !isFalsyBooleanCallback(
            props.resetValueOnSelect ?? current.getState().resetValueOnSelect,
            event,
          )
        ) {
          current.resetInputValue();
        }

        current.setSelectedValue((previous) => {
          if (!Array.isArray(previous)) {
            return value;
          }

          return previous.includes(value)
            ? previous.filter((v) => v !== value)
            : [...previous, value];
        });
      }
      if (!isFalsyBooleanCallback(setValue, event)) {
        current.setInputValue(value);
      }
    }
    if (
      !isFalsyBooleanCallback(
        props.hideOnClick ?? (value != null && !multi),
        event,
      )
    ) {
      current.hide();
    }
  };

  const onKeyDown: JSX.EventHandler<HTMLDivElement, KeyboardEvent> = (
    event,
  ) => {
    callEvent(props.onKeyDown, event);
    if (event.defaultPrevented) return;

    const current = store();
    const { compositeElement, selectElement } = current.getState();
    if (!compositeElement) return;
    if (compositeElement === selectElement) return;
    if (hasFocus(compositeElement)) return;

    const printable =
      event.key.length === 1 && !event.ctrlKey && !event.metaKey;
    const paste =
      (isApple() ? event.metaKey : event.ctrlKey) &&
      event.key.toLowerCase() === "v";
    if (
      !printable &&
      !paste &&
      event.key !== "Backspace" &&
      event.key !== "Delete"
    )
      return;
    if (isTextField(compositeElement)) {
      queueMicrotask(() => compositeElement.focus());
      current.setInputValue(compositeElement.value);
    } else {
      compositeElement.focus();
      if (
        "value" in compositeElement &&
        typeof compositeElement.value === "string"
      ) {
        current.setInputValue(compositeElement.value);
      }
    }
  };

  const wrapInstance: WrapInstance = (render) => (
    <ComboboxItemValueContext value={value}>
      <ComboboxItemCheckedContext value={checked}>
        {props.wrapInstance ? props.wrapInstance(render) : render()}
      </ComboboxItemCheckedContext>
    </ComboboxItemValueContext>
  );

  const rest = omit(
    props,
    "value",
    "hideOnClick",
    "setValueOnClick",
    "selectValueOnClick",
    "resetValueOnSelect",
    "focusOnHover",
    "blurOnHoverEnd",
  );

  const item = useCompositeItem<TagName>(
    merge(rest, {
      get store() {
        return store();
      },
      get role() {
        return props.role ?? (role() as ComboboxItemProps["role"]);
      },
      get children() {
        return props.children ?? value();
      },
      get "aria-selected"() {
        return (
          props["aria-selected"] ??
          ((selectMode() || multiple()) && selected() != null
            ? selected()
              ? ("true" as const)
              : ("false" as const)
            : undefined)
        );
      },
      get "data-autofocus"() {
        return (
          props["data-autofocus"] ??
          (props.autoFocus == null && props.autofocus == null && autoFocus()
            ? "true"
            : undefined)
        );
      },
      get preventScrollOnKeyDown() {
        return props.preventScrollOnKeyDown ?? selectMode();
      },
      get unstable_scrollIntoView() {
        return props.unstable_scrollIntoView ?? getScrollItemIntoView(store());
      },
      getItem(
        item: Parameters<NonNullable<CompositeItemOptions["getItem"]>>[0],
      ) {
        const next = {
          ...item,
          value: selectMode() && disabledFromProps(props) ? undefined : value(),
        };

        return props.getItem ? props.getItem(next) : next;
      },
      moveOnKeyPress(event: KeyboardEvent & { currentTarget: HTMLElement }) {
        if (isFalsyBooleanCallback(props.moveOnKeyPress, event)) return false;
        const element = store().getState().compositeElement;
        if (element) {
          element.dispatchEvent(
            new (getWindow(element).Event)("combobox-item-move"),
          );
        }

        return true;
      },
      onClick,
      onKeyDown,
      wrapInstance,
    }),
  );

  return useCompositeHover(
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
        if (isFalsyBooleanCallback(props.focusOnHover ?? selectMode(), event))
          return false;
        return store().getState().open;
      },
    }),
  );
}

/** Renders a selectable option, with keyboard and pointer navigation. */
export function ComboboxItem<T extends ValidComponent = TagName>(
  props: ComboboxItemProps<T>,
) {
  return createInstance(TagName, useComboboxItem(props as ComboboxItemProps));
}

export interface ComboboxItemOptions<T extends ValidComponent = TagName>
  extends CompositeItemOptions<T>, CompositeHoverOptions<T> {
  store?: ComboboxStore;
  value?: string;
  hideOnClick?: BooleanOrCallback<ClickEvent>;
  setValueOnClick?: BooleanOrCallback<ClickEvent>;
  selectValueOnClick?: BooleanOrCallback<ClickEvent>;
  resetValueOnSelect?: BooleanOrCallback<ClickEvent>;
}
export type ComboboxItemProps<T extends ValidComponent = TagName> = Props<
  T,
  ComboboxItemOptions<T>
>;

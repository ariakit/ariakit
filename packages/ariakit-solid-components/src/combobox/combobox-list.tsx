import { useStoreState } from "@ariakit/solid-store";
import {
  createInstance,
  callEvent,
  createMergedRef,
} from "@ariakit/solid-utils";
import type { Props, Options, WrapInstance } from "@ariakit/solid-utils";
import {
  getItemRoleByPopupRole,
  getWindow,
  isFocusable,
  isSelfTarget,
} from "@ariakit/utils";
import { isServer } from "@solidjs/web";
import type { JSX, ValidComponent } from "@solidjs/web";
import {
  createRenderEffect,
  createSignal,
  createUniqueId,
  merge,
  omit,
  onCleanup,
  useContext,
} from "solid-js";
import { getTreeActiveElement } from "../composite/utils.ts";
import {
  createDialogLabel,
  DialogHeadingContext,
} from "../dialog/dialog-context.tsx";
import { isHidden } from "../disclosure/disclosure-content.tsx";
import type { DisclosureContentOptions } from "../disclosure/disclosure-content.tsx";
import { useAttribute, useComboboxElement } from "./__utils.ts";
import {
  ComboboxHeadingContext,
  ComboboxListRoleContext,
  ComboboxScopedContextProvider,
  useComboboxContext,
  useComboboxScopedContext,
  useComboboxStoreSource,
} from "./combobox-context.tsx";
import type { ComboboxStore } from "./combobox-store.ts";
const TagName = "div";
type TagName = typeof TagName;

export function useComboboxList<T extends ValidComponent = TagName>(
  props?: ComboboxListProps<T>,
): Props<T>;
export function useComboboxList(props: ComboboxListProps = {}) {
  const scope = useComboboxScopedContext(true);
  const store = useComboboxStoreSource(
    props,
    "ComboboxList",
    useComboboxContext(),
  );

  const fallback = createUniqueId();
  const [element, setElement] = createSignal<HTMLDivElement | undefined>(
    undefined,
    { ownedWrite: true },
  );
  const ref = createMergedRef(props, setElement);
  useComboboxElement(
    () => (store() === scope ? undefined : store()),
    "contentElement",
    element,
  );

  const mounted = useStoreState(store, "mounted");
  const content = useStoreState(store, "contentElement");
  const multiple = useStoreState(store, ["selectedValue"], (state) =>
    Array.isArray(state.selectedValue),
  );
  const hidden = () => isHidden(mounted(), props.hidden, props.alwaysVisible);
  const [nested, setNested] = createSignal(false);

  createRenderEffect(
    () => mounted() && element() === content() && element(),
    (node) => {
      if (!node) return;
      const update = () =>
        setNested(!!node.querySelector("[data-combobox-list]"));
      const observer = new (getWindow(node).MutationObserver)(update);
      observer.observe(node, { subtree: true, childList: true });
      update();

      return () => observer.disconnect();
    },
  );

  const attribute = useAttribute(element, "role");
  const role = () => attribute() || props.role || "listbox";
  const listRole = {
    get store() {
      return store();
    },
    get role() {
      const value = role();
      return value === "grid" || getItemRoleByPopupRole(value)
        ? value
        : "listbox";
    },
  };
  const heading = useContext(ComboboxHeadingContext) ?? createDialogLabel();

  const label = useStoreState(
    store,
    ["selectLabelElement", "labelElement"],
    (state) => state.selectLabelElement ?? state.labelElement,
  );

  const labelId = useAttribute(label, "id");
  let instance: object | undefined;

  const wrapInstance: WrapInstance = (render) => {
    const token = {};
    instance = token;
    if (!isServer) {
      onCleanup(() => {
        if (instance === token) {
          setElement(undefined);
        }
      });
    }

    return (
      <ComboboxScopedContextProvider value={store()}>
        <ComboboxHeadingContext value={heading}>
          <DialogHeadingContext value={heading[1]}>
            <ComboboxListRoleContext value={listRole}>
              {props.wrapInstance ? props.wrapInstance(render) : render()}
            </ComboboxListRoleContext>
          </DialogHeadingContext>
        </ComboboxHeadingContext>
      </ComboboxScopedContextProvider>
    );
  };

  const onFocus: JSX.FocusEventHandler<HTMLDivElement, FocusEvent> = (
    event,
  ) => {
    callEvent(props.onFocus, event);
    if (event.defaultPrevented) return;
    if (!isSelfTarget(event)) return;

    const composite = store().getState().compositeElement;
    if (!composite) return;
    if (!isFocusable(composite)) return;

    const node = event.currentTarget;

    queueMicrotask(() => {
      if (getTreeActiveElement(node) === node) {
        composite.focus();
      }
    });
  };

  return merge(omit(props, "store", "alwaysVisible"), {
    get id() {
      return props.id || fallback;
    },
    get ref() {
      return ref();
    },
    get role() {
      return props.role ?? (nested() ? undefined : "listbox");
    },
    get "aria-multiselectable"() {
      return (
        props["aria-multiselectable"] ??
        (!nested() && multiple() && ["listbox", "tree", "grid"].includes(role())
          ? ("true" as const)
          : undefined)
      );
    },
    get "aria-labelledby"() {
      return (
        props["aria-labelledby"] ??
        (props["aria-label"] == null ? heading[0]() || labelId() : undefined)
      );
    },
    "data-combobox-list": "",
    get hidden() {
      return props.hidden ?? hidden();
    },
    get style() {
      const style = props.style;
      if (!hidden()) {
        return style;
      }

      return typeof style === "string"
        ? style + ";display:none"
        : { ...style, display: "none" };
    },
    // Keep scrollable lists out of the tab order, even with an authored
    // tabindex. See https://github.com/ariakit/ariakit/issues/6868
    tabindex: -1,
    onFocus,
    wrapInstance,
  });
}

/** Renders the option list and connects it to the input or select. */
export function ComboboxList<T extends ValidComponent = TagName>(
  props: ComboboxListProps<T>,
) {
  return createInstance(TagName, useComboboxList(props as ComboboxListProps));
}

export interface ComboboxListOptions<T extends ValidComponent = TagName>
  extends Options<T>, Pick<DisclosureContentOptions<T>, "alwaysVisible"> {
  store?: ComboboxStore;
}
export type ComboboxListProps<T extends ValidComponent = TagName> = Props<
  T,
  ComboboxListOptions<T>
>;

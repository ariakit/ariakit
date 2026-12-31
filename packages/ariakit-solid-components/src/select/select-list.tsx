import { useStoreState } from "@ariakit/solid-store";
import { callEvent, createInstance } from "@ariakit/solid-utils";
import type { Props, WrapInstance } from "@ariakit/solid-utils";
import {
  invariant,
  isFalsyBooleanCallback,
  isSelfTarget,
} from "@ariakit/utils";
import type { BooleanOrCallback } from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import {
  createContext,
  createRenderEffect,
  createSignal,
  createUniqueId,
  merge,
  omit,
  untrack,
  useContext,
} from "solid-js";
import { useAttribute } from "../combobox/__utils.ts";
import type { CompositeTypeaheadOptions } from "../composite/composite-typeahead.tsx";
import { useCompositeTypeahead } from "../composite/composite-typeahead.tsx";
import type { CompositeOptions } from "../composite/composite.tsx";
import { useComposite } from "../composite/composite.tsx";
import { createDialogLabel } from "../dialog/dialog-context.tsx";
import type { DisclosureContentOptions } from "../disclosure/disclosure-content.tsx";
import { isHidden } from "../disclosure/disclosure-content.tsx";
import { SelectListRoleContext } from "./__list-role.ts";
import { useSelectRef } from "./__utils.ts";
import {
  SelectHeadingContext,
  SelectScopedContextProvider,
  useSelectContext,
} from "./select-context.tsx";
import type { SelectStore } from "./select-store.ts";

const TagName = "div";
type TagName = typeof TagName;
type KeyHandler = JSX.EventHandler<HTMLDivElement, KeyboardEvent>;

const SelectListContext = createContext<
  ((store: SelectStore | null) => void) | null
>(null);

export function useSelectList<T extends ValidComponent = TagName>(
  props?: SelectListProps<T>,
): Props<T>;
export function useSelectList(props: SelectListProps = {}) {
  const context = useSelectContext();

  const store = () => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "SelectList must receive a `store` prop or be wrapped in a SelectProvider component.",
    );

    return store;
  };

  const fallback = createUniqueId();
  const value = useStoreState(store, "value");
  const multiple = () => Array.isArray(value());
  const mounted = useStoreState(store, "mounted");

  // Keep the value from before the user started navigating this popup.
  let initialValue = untrack(value);

  createRenderEffect(
    () => (mounted() ? undefined : value()),
    (next) => {
      if (next !== undefined) {
        initialValue = next;
      }
    },
  );

  const onKeyDown: KeyHandler = (event) => {
    callEvent(props.onKeyDown, event);
    if (event.defaultPrevented) return;

    if (
      event.key === "Escape" &&
      !multiple() &&
      !isFalsyBooleanCallback(props.resetOnEscape, event)
    ) {
      store().setValue(initialValue);
    }
    if (
      (event.key === " " || event.key === "Enter") &&
      isSelfTarget(event) &&
      !isFalsyBooleanCallback(props.hideOnEnter, event)
    ) {
      event.preventDefault();
      store().hide();
    }
  };

  const heading = useContext(SelectHeadingContext) ?? createDialogLabel();
  const labelId = useAttribute(useStoreState(store, "labelElement"), "id");
  const [child, setChild] = createSignal<SelectStore | null>(null, {
    ownedWrite: true,
  });
  const setParent = useContext(SelectListContext);

  createRenderEffect(store, (store) => {
    if (!setParent) return;
    setParent(store);
    return () => setParent(null);
  });

  // With a search field or a nested list the inner widget handles navigation.
  const composite = () =>
    props.composite ?? (!store().combobox && child() !== store());
  const ref = useSelectRef(
    props,
    () => (composite() ? store() : undefined),
    "listElement",
  );

  const listRole = useAttribute(useStoreState(store, "listElement"), "role");
  const role = {
    get store() {
      return store();
    },
    get role() {
      if (!(props.composite ?? !store().combobox)) return;

      return (
        listRole() ??
        (props.role === false ? undefined : (props.role ?? "listbox"))
      );
    },
  };

  const wrapInstance: WrapInstance = (render) => (
    <SelectScopedContextProvider value={store()}>
      <SelectListContext value={setChild}>
        <SelectListRoleContext value={role}>
          <SelectHeadingContext value={heading}>
            {ref.wrapInstance(render)}
          </SelectHeadingContext>
        </SelectListRoleContext>
      </SelectListContext>
    </SelectScopedContextProvider>
  );

  const hidden = () => isHidden(mounted(), props.hidden, props.alwaysVisible);
  const rest = omit(
    props,
    "resetOnEscape",
    "hideOnEnter",
    "alwaysVisible",
    "typeahead",
  );

  const list = useComposite<TagName>(
    merge(rest, ref, {
      get store() {
        return store();
      },
      get composite() {
        return composite();
      },
      get role(): SelectListProps["role"] {
        return props.role ?? (composite() ? "listbox" : undefined);
      },
      get "aria-multiselectable"() {
        return (
          props["aria-multiselectable"] ??
          (composite() && multiple() ? "true" : undefined)
        );
      },
      get "aria-labelledby"() {
        return (
          props["aria-labelledby"] ??
          (props["aria-label"] != null ? undefined : heading[0]() || labelId())
        );
      },
      get id() {
        return props.id || fallback;
      },
      get hidden() {
        return props.hidden ?? hidden();
      },
      get style(): SelectListProps["style"] {
        const style = props.style;
        if (!hidden()) {
          return style;
        }
        if (typeof style === "string") {
          return `${style};display:none`;
        }

        return { ...style, display: "none" };
      },
      onKeyDown,
      wrapInstance,
    }),
  );

  return useCompositeTypeahead<TagName>(
    merge(list, {
      get store() {
        return store();
      },
      get typeahead() {
        return props.typeahead ?? !store().combobox;
      },
    }),
  );
}

/**
 * Renders a list of selectable items with keyboard navigation and typeahead.
 */
export function SelectList<T extends ValidComponent = TagName>(
  props: SelectListProps<T>,
) {
  return createInstance(TagName, useSelectList(props as SelectListProps));
}

export interface SelectListOptions<T extends ValidComponent = TagName>
  extends
    CompositeOptions<T>,
    Omit<CompositeTypeaheadOptions<T>, "store" | "onKeyDownCapture">,
    Pick<DisclosureContentOptions, "alwaysVisible"> {
  store?: SelectStore;
  /** Restore the initial single selection on Escape. Defaults to true. */
  resetOnEscape?: BooleanOrCallback<Parameters<KeyHandler>[0]>;
  /** Hide on Enter or Space when the list itself has focus. */
  hideOnEnter?: BooleanOrCallback<Parameters<KeyHandler>[0]>;
}

export type SelectListProps<T extends ValidComponent = TagName> = Props<
  T,
  SelectListOptions<T>
>;

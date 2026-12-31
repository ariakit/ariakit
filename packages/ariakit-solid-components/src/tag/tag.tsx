import { callEvent, createInstance } from "@ariakit/solid-utils";
import type { Props, WrapInstance } from "@ariakit/solid-utils";
import { isApple, isFalsyBooleanCallback } from "@ariakit/utils";
import type { BooleanOrCallback } from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { createSignal, merge, omit } from "solid-js";
import { useCompositeItem } from "../composite/composite-item.tsx";
import type { CompositeItemOptions } from "../composite/composite-item.tsx";
import {
  TagRemoveIdContext,
  TagValueContext,
  useTagContext,
} from "./tag-context.tsx";
import type { TagStore } from "./tag-store.ts";
import { useTagSource, useTouchDevice } from "./utils.ts";

const TagName = "div";
type TagName = typeof TagName;
type KeyHandler = JSX.EventHandler<HTMLDivElement, KeyboardEvent>;

export function useTag<T extends ValidComponent = TagName>(
  props: TagProps<T>,
): Props<T>;
export function useTag(props: TagProps) {
  const source = useTagSource(props, useTagContext(), "Tag");
  const touch = useTouchDevice();
  const [removeId, setRemoveId] = createSignal<string>();

  const getItem: NonNullable<CompositeItemOptions["getItem"]> = (item) => {
    const next = { ...item, value: props.value };
    return props.getItem ? props.getItem(next) : next;
  };

  const onKeyDown: KeyHandler = (event) => {
    callEvent(props.onKeyDown, event);
    if (event.defaultPrevented) return;

    const store = source();
    const backspace = event.key === "Backspace";
    if (
      (backspace || event.key === "Delete") &&
      !isFalsyBooleanCallback(props.removeOnKeyPress, event)
    ) {
      event.preventDefault();
      store.removeValue(props.value);
      store.move(backspace ? store.previous() || store.next() : store.next());
    }

    // Redirect typing and paste to the input before the browser inserts text.
    const printable =
      !event.ctrlKey && !event.metaKey && event.key.length === 1;
    const mod = isApple() ? event.metaKey : event.ctrlKey;
    const paste = mod && (event.key === "v" || event.key === "V");
    if (printable || paste) {
      store.getState().inputElement?.focus();
    }
  };

  const wrapInstance: WrapInstance = (render) => (
    <TagValueContext value={() => props.value}>
      <TagRemoveIdContext value={setRemoveId}>
        {props.wrapInstance ? props.wrapInstance(render) : render()}
      </TagRemoveIdContext>
    </TagValueContext>
  );

  return useCompositeItem<TagName>(
    merge(omit(props, "value", "removeOnKeyPress"), {
      get store() {
        return source();
      },
      get role() {
        return props.role ?? (touch() ? "listitem" : "option");
      },
      get children() {
        return props.children ?? props.value;
      },
      get "aria-describedby"() {
        return props["aria-describedby"] ?? removeId();
      },
      getItem,
      onKeyDown,
      wrapInstance,
    }),
  );
}

/** A selectable tag that can be removed with Backspace or Delete. */
export function Tag<T extends ValidComponent = TagName>(props: TagProps<T>) {
  return createInstance(TagName, useTag(props as TagProps));
}

export interface TagOptions<
  T extends ValidComponent = TagName,
> extends CompositeItemOptions<T> {
  store?: TagStore;
  /** Unique value and default content of the tag. */
  value: string;
  /** Allow Backspace and Delete to remove this tag. Defaults to true. */
  removeOnKeyPress?: BooleanOrCallback<Parameters<KeyHandler>[0]>;
}

export type TagProps<T extends ValidComponent = TagName> = Props<
  T,
  TagOptions<T>
>;

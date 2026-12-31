import { callEvent, createInstance } from "@ariakit/solid-utils";
import type { HTMLProps, Options, Props } from "@ariakit/solid-utils";
import { isFalsyBooleanCallback } from "@ariakit/utils";
import type { BooleanOrCallback } from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import {
  createEffect,
  createUniqueId,
  merge,
  omit,
  untrack,
  useContext,
} from "solid-js";
import {
  TagRemoveIdContext,
  TagValueContext,
  useTagContext,
} from "./tag-context.tsx";
import type { TagStore } from "./tag-store.ts";
import { useTagSource, useTouchDevice } from "./utils.ts";

const TagName = "button";
type TagName = typeof TagName;
type ClickHandler = JSX.EventHandler<HTMLButtonElement, MouseEvent>;

function RemoveIcon() {
  return (
    <svg
      display="block"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width={1.5}
      stroke-linecap="round"
      stroke-linejoin="round"
      height="1em"
      width="1em"
      aria-hidden="true"
    >
      <path d="M7.28782 5.46243C7.80963 4.92308 8.07054 4.65341 8.37751 4.46038C8.64963 4.28926 8.94749 4.16299 9.25969 4.0864C9.61186 4 9.98709 4 10.7375 4H16.8C17.9201 4 18.4802 4 18.908 4.21799C19.2843 4.40973 19.5903 4.71569 19.782 5.09202C20 5.51984 20 6.0799 20 7.2V16.8C20 17.9201 20 18.4802 19.782 18.908C19.5903 19.2843 19.2843 19.5903 18.908 19.782C18.4802 20 17.9201 20 16.8 20H10.7512C9.99584 20 9.61818 20 9.264 19.9126C8.95004 19.8351 8.65067 19.7073 8.37748 19.5342C8.06931 19.339 7.80802 19.0663 7.28544 18.521L2.59879 13.63C2.03714 13.0439 1.75631 12.7508 1.65115 12.4158C1.55859 12.121 1.55935 11.8048 1.65332 11.5104C1.7601 11.1759 2.04233 10.8842 2.60679 10.3008L7.28782 5.46243Z" />
      <path d="M10.052 9L16 15M15.948 9L10 15" />
    </svg>
  );
}

function RemoveSpan(props: HTMLProps<TagName>) {
  return <span {...(props as HTMLProps<"span">)} />;
}

export function useTagRemove<T extends ValidComponent = TagName>(
  props?: TagRemoveProps<T>,
): Props<T>;
export function useTagRemove(props: TagRemoveProps = {}) {
  const source = useTagSource(props, useTagContext(), "TagRemove");
  // Validate the store now, even if the button is never clicked.
  untrack(source);
  const setRemoveId = useContext(TagRemoveIdContext);
  const tagValue = useContext(TagValueContext);
  const value = () => props.value ?? tagValue?.();
  const touch = useTouchDevice();
  const defaultId = createUniqueId();
  const id = () => props.id || defaultId;
  if (setRemoveId) {
    createEffect(id, (value) => {
      setRemoveId(value);
      return () => setRemoveId();
    });
  }

  const onClick: ClickHandler = (event) => {
    callEvent(props.onClick, event);
    if (event.defaultPrevented) return;

    const tag = value();
    if (!tag) return;
    if (isFalsyBooleanCallback(props.removeOnClick, event)) return;

    const store = source();
    const { inputElement } = store.getState();
    store.removeValue(tag);
    inputElement?.focus();
  };

  return merge(omit(props, "store", "value", "removeOnClick"), {
    get id() {
      return id();
    },
    get role() {
      return props.role ?? (tagValue && touch() ? "button" : undefined);
    },
    get "aria-hidden"() {
      return (
        props["aria-hidden"] ?? (tagValue && !touch() ? "true" : undefined)
      );
    },
    get "aria-label"() {
      if (props["aria-label"] != null || !tagValue) {
        return props["aria-label"];
      }

      return touch()
        ? `Remove ${value()}`
        : "Press Delete or Backspace to remove";
    },
    get children() {
      return props.children ?? (tagValue ? <RemoveIcon /> : undefined);
    },
    get render() {
      return props.render ?? (tagValue ? RemoveSpan : undefined);
    },
    onClick,
  });
}

/** Renders a removal icon inside a tag, or a standalone button outside it. */
export function TagRemove<T extends ValidComponent = TagName>(
  props: TagRemoveProps<T>,
) {
  return createInstance(TagName, useTagRemove(props as TagRemoveProps));
}

export interface TagRemoveOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {
  store?: TagStore;
  /** Defaults to the containing tag's value. */
  value?: string;
  /** Allow a click to remove the tag. Defaults to true. */
  removeOnClick?: BooleanOrCallback<Parameters<ClickHandler>[0]>;
}

export type TagRemoveProps<T extends ValidComponent = TagName> = Props<
  T,
  TagRemoveOptions<T>
>;

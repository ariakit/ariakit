import { useStoreState } from "@ariakit/solid-store";
import { callEvent, createInstance } from "@ariakit/solid-utils";
import type { Options, Props, WrapInstance } from "@ariakit/solid-utils";
import {
  getClosestFocusable,
  isApple,
  queueBeforeEvent,
  UndoManager,
} from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { merge, omit } from "solid-js";
import { TagContextProvider, useTagProviderContext } from "./tag-context.tsx";
import type { TagStore } from "./tag-store.ts";
import { useElementId, useTagSource } from "./utils.ts";

const TagName = "div";
type TagName = typeof TagName;
type HTMLType = HTMLElementTagNameMap[TagName];

export function useTagControl<T extends ValidComponent = TagName>(
  props?: TagControlProps<T>,
): Props<T>;
export function useTagControl(props: TagControlProps = {}) {
  const source = useTagSource(props, useTagProviderContext(), "TagControl");
  const labelId = useElementId(useStoreState(source, "labelElement"));

  const onMouseDown: JSX.EventHandler<HTMLType, MouseEvent> = (event) => {
    callEvent(props.onMouseDown, event);
    if (event.defaultPrevented) return;

    const { currentTarget } = event;
    const target = getClosestFocusable(event.target as HTMLElement);
    if (target !== currentTarget && currentTarget.contains(target)) return;

    // Wait for the browser to finish its own mousedown focus change.
    const { inputElement } = source().getState();
    queueBeforeEvent(currentTarget, "mouseup", () => inputElement?.focus());
  };

  // The list and input are siblings, so handle shortcuts on their shared
  // parent.
  const onKeyDown: JSX.EventHandler<HTMLType, KeyboardEvent> = (event) => {
    callEvent(props.onKeyDown, event);
    if (event.defaultPrevented) return;

    const pc = !isApple();
    if (!(pc ? event.ctrlKey : event.metaKey)) return;

    const z = event.key === "z" || event.key === "Z";
    if ((event.shiftKey && z) || (pc && event.key === "y")) {
      event.preventDefault();
      void UndoManager.redo();
    } else if (z) {
      event.preventDefault();
      void UndoManager.undo();
    }
  };

  const wrapInstance: WrapInstance = (render) => (
    <TagContextProvider value={source()}>
      {props.wrapInstance ? props.wrapInstance(render) : render()}
    </TagContextProvider>
  );

  return merge(omit(props, "store"), {
    get role() {
      return props.role ?? "group";
    },
    get "aria-labelledby"() {
      return (
        props["aria-labelledby"] ??
        (props["aria-label"] == null ? labelId() : undefined)
      );
    },
    onMouseDown,
    onKeyDown,
    wrapInstance,
  });
}

/** Groups the tag list and input into a single field. */
export function TagControl<T extends ValidComponent = TagName>(
  props: TagControlProps<T>,
) {
  return createInstance(TagName, useTagControl(props as TagControlProps));
}

export interface TagControlOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {
  store?: TagStore;
}

export type TagControlProps<T extends ValidComponent = TagName> = Props<
  T,
  TagControlOptions<T>
>;

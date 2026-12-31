import { useStoreState } from "@ariakit/solid-store";
import { createInstance } from "@ariakit/solid-utils";
import type { Props, WrapInstance } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import { useComposite } from "../composite/composite.tsx";
import type { CompositeOptions } from "../composite/composite.tsx";
import {
  TagScopedContextProvider,
  useTagProviderContext,
} from "./tag-context.tsx";
import type { TagStore } from "./tag-store.ts";
import { useElementId, useTagSource, useTouchDevice } from "./utils.ts";

const TagName = "div";
type TagName = typeof TagName;

export function useTagList<T extends ValidComponent = TagName>(
  props?: TagListProps<T>,
): Props<T>;
export function useTagList(props: TagListProps = {}) {
  const source = useTagSource(props, useTagProviderContext(), "TagList");
  const labelId = useElementId(useStoreState(source, "labelElement"));
  const orientation = useStoreState(source, "orientation");
  const touch = useTouchDevice();

  const wrapInstance: WrapInstance = (render) => (
    <TagScopedContextProvider value={source()}>
      {props.wrapInstance ? props.wrapInstance(render) : render()}
    </TagScopedContextProvider>
  );

  return useComposite<TagName>(
    merge(
      {
        "aria-live": "polite" as const,
        "aria-relevant": "all" as const,
        "aria-atomic": "true" as const,
      },
      props,
      {
        get store() {
          return source();
        },
        get role() {
          return props.role ?? (touch() ? "list" : "listbox");
        },
        get "aria-orientation"() {
          const value = orientation();
          return (
            props["aria-orientation"] ?? (value === "both" ? undefined : value)
          );
        },
        get "aria-labelledby"() {
          return (
            props["aria-labelledby"] ??
            (props["aria-label"] == null ? labelId() : undefined)
          );
        },
        wrapInstance,
      },
    ),
  );
}

/** Renders the listbox of tags. Render the input as its sibling. */
export function TagList<T extends ValidComponent = TagName>(
  props: TagListProps<T>,
) {
  return createInstance(TagName, useTagList(props as TagListProps));
}

export interface TagListOptions<
  T extends ValidComponent = TagName,
> extends CompositeOptions<T> {
  store?: TagStore;
}

export type TagListProps<T extends ValidComponent = TagName> = Props<
  T,
  TagListOptions<T>
>;

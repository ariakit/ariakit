import { useStoreState } from "@ariakit/solid-store";
import { createInstance, createMergedRef } from "@ariakit/solid-utils";
import type { Options, Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import {
  createRenderEffect,
  createSignal,
  createUniqueId,
  merge,
  omit,
} from "solid-js";
import { useTagContext } from "./tag-context.tsx";
import type { TagStore } from "./tag-store.ts";
import { useElementId, useTagSource } from "./utils.ts";

const TagName = "label";
type TagName = typeof TagName;

export function useTagLabel<T extends ValidComponent = TagName>(
  props?: TagLabelProps<T>,
): Props<T>;
export function useTagLabel(props: TagLabelProps = {}) {
  const source = useTagSource(props, useTagContext(), "TagLabel");
  const defaultId = createUniqueId();
  const inputId = useElementId(useStoreState(source, "inputElement"));
  const [element, setElement] = createSignal<HTMLLabelElement>();
  const ref = createMergedRef(props, setElement);

  createRenderEffect(
    () => ({ store: source(), node: element() }),
    ({ store, node }) => {
      if (!node) return;
      store.setLabelElement(node);
      return () => store.setLabelElement(null);
    },
  );

  return merge(omit(props, "store"), {
    get id() {
      return props.id || defaultId;
    },
    get for() {
      return props.for ?? inputId();
    },
    get ref() {
      return ref();
    },
  });
}

/** Labels the input, the tag list and their enclosing control. */
export function TagLabel<T extends ValidComponent = TagName>(
  props: TagLabelProps<T>,
) {
  return createInstance(TagName, useTagLabel(props as TagLabelProps));
}

export interface TagLabelOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {
  store?: TagStore;
}

export type TagLabelProps<T extends ValidComponent = TagName> = Props<
  T,
  TagLabelOptions<T>
>;

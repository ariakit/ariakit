import { createInstance } from "@ariakit/solid-utils";
import type { Options, Props, WrapInstance } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge, omit } from "solid-js";
import {
  CollectionScopedContextProvider,
  useCollectionProviderContext,
} from "./collection-context.tsx";
import type { CollectionStore } from "./collection-store.ts";

const TagName = "div";
type TagName = typeof TagName;

/** Returns props that scope the collection store to the rendered subtree. */
export function useCollection<T extends ValidComponent = TagName>(
  props?: CollectionProps<T>,
): Props<T>;
export function useCollection(props: CollectionProps = {}) {
  const context = useCollectionProviderContext();

  const wrapInstance: WrapInstance = (element) => (
    <CollectionScopedContextProvider value={props.store ?? context}>
      {props.wrapInstance ? props.wrapInstance(element) : element()}
    </CollectionScopedContextProvider>
  );

  return merge(omit(props, "store"), { wrapInstance });
}

/** Renders a container that shares its store with collection items. */
export function Collection<T extends ValidComponent = TagName>(
  props: CollectionProps<T>,
) {
  return createInstance(TagName, useCollection(props as CollectionProps));
}

export interface CollectionOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {
  /** Defaults to the closest collection provider outside another collection. */
  store?: CollectionStore;
}

export type CollectionProps<T extends ValidComponent = TagName> = Props<
  T,
  CollectionOptions<T>
>;

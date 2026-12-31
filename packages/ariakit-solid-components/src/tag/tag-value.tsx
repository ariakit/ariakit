import { useStoreState } from "@ariakit/solid-store";
import type { JSX } from "@solidjs/web";
import { useTagContext } from "./tag-context.tsx";
import type { TagStore, TagStoreState } from "./tag-store.ts";
import { useTagSource } from "./utils.ts";

/** Renders the input draft, optionally through a child function. */
export function TagValue(props: TagValueProps = {}) {
  const source = useTagSource(props, useTagContext(), "TagValue");
  const value = useStoreState(source, "value");
  return <>{props.children ? props.children(value()) : value()}</>;
}

export interface TagValueProps {
  store?: TagStore;
  children?: (value: TagStoreState["value"]) => JSX.Element;
}

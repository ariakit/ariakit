import { useStoreState } from "@ariakit/solid-store";
import type { JSX } from "@solidjs/web";
import { useTagContext } from "./tag-context.tsx";
import type { TagStore, TagStoreState } from "./tag-store.ts";
import { useTagSource } from "./utils.ts";

/** Renders the selected tags, optionally through a child function. */
export function TagValues(props: TagValuesProps = {}) {
  const source = useTagSource(props, useTagContext(), "TagValues");
  const values = useStoreState(source, "values");
  return <>{props.children ? props.children(values()) : values()}</>;
}

export interface TagValuesProps {
  store?: TagStore;
  children?: (values: TagStoreState["values"]) => JSX.Element;
}

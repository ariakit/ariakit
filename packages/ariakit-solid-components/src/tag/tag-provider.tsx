import type { JSX } from "@solidjs/web";
import { createMemo, merge, omit } from "solid-js";
import { TagContextProvider } from "./tag-context.tsx";
import { createTagStore } from "./tag-store.ts";
import type { TagStoreProps } from "./tag-store.ts";

/** Shares a tag store with descendants. */
export function TagProvider(props: TagProviderProps = {}) {
  const options = omit(props, "children");
  // The core composite binds its item registry to the parent at creation.
  const parent = createMemo(() => options.store);
  const store = createMemo(() =>
    createTagStore(merge(options, { store: parent() })),
  );

  return (
    <TagContextProvider value={store()}>{props.children}</TagContextProvider>
  );
}

export interface TagProviderProps extends TagStoreProps {
  children?: JSX.Element;
}

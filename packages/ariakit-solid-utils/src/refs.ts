import type { JSX } from "@solidjs/web";
import { createMemo, isStatic, untrack } from "solid-js";

/**
 * Compose refs with Solid's native ref arrays. A spread can replace the ref
 * without replacing the element. Keep the array stable on unrelated updates so
 * Solid doesn't attach all the callbacks again.
 */
export function createMergedRef<T>(
  props: { ref?: JSX.Ref<T> },
  internal: JSX.RefCallback<T>,
) {
  const read = (): JSX.Ref<T>[] => [internal, props.ref];
  if (untrack(() => isStatic(props, "ref"))) {
    const refs = untrack(read);
    return () => refs;
  }

  return createMemo(read, { equals: (a, b) => a[1] === b[1] });
}

import { createInstance, createMergedRef } from "@ariakit/solid-utils";
import type {
  HTMLProps,
  Options,
  Props,
  WrapInstance,
} from "@ariakit/solid-utils";
import { getAllTabbableIn } from "@ariakit/utils";
import { isServer } from "@solidjs/web";
import type { ValidComponent } from "@solidjs/web";
import { merge, omit } from "solid-js";
import { FocusTrap } from "./focus-trap.tsx";

const TagName = "div";
type TagName = typeof TagName;

/** Returns props for a region that can trap focus. */
export function useFocusTrapRegion<T extends ValidComponent = TagName>(
  props?: FocusTrapRegionProps<T>,
): HTMLProps<T, FocusTrapRegionOptions<T>>;
export function useFocusTrapRegion(props: FocusTrapRegionProps = {}) {
  let container: HTMLDivElement | undefined;

  const ref = createMergedRef<HTMLDivElement>(props, (node) => {
    container = node;
  });

  const onFocus = (event: FocusEvent) => {
    if (!container) return;
    const tabbables = getAllTabbableIn(container, true);
    const first = tabbables[0];
    if (!first) {
      return container.focus();
    }
    if (event.relatedTarget === first) {
      tabbables.at(-1)?.focus();
    } else {
      first.focus();
    }
  };

  // Keep a stable sibling next to the region. Otherwise, when both traps
  // appear, Solid can replace the region with the first trap and reinsert it,
  // losing focus on browsers without Element.moveBefore.
  const marker = isServer ? null : document.createTextNode("");

  const wrapInstance: WrapInstance = (element) => (
    <>
      {props.enabled && <FocusTrap onFocusIn={onFocus} />}
      {marker}
      {props.wrapInstance ? props.wrapInstance(element) : element()}
      {props.enabled && <FocusTrap onFocusIn={onFocus} />}
    </>
  );

  return merge(omit(props, "enabled"), {
    get ref() {
      return ref();
    },
    wrapInstance,
  });
}

/** Traps focus inside a region when enabled. */
export function FocusTrapRegion(props: FocusTrapRegionProps) {
  return createInstance(TagName, useFocusTrapRegion(props));
}

export interface FocusTrapRegionOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {
  /** Whether to trap focus inside the region. Defaults to false. */
  enabled?: boolean;
}

export type FocusTrapRegionProps<T extends ValidComponent = TagName> = Props<
  T,
  FocusTrapRegionOptions<T>
>;

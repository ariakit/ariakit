import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import { invariant } from "@ariakit/utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import { useHovercardTrigger } from "./__hovercard-trigger.tsx";
import type { HovercardTriggerOptions } from "./__hovercard-trigger.tsx";
import { useHovercardProviderContext } from "./hovercard-context.tsx";
import type { HovercardStore } from "./hovercard-store.ts";

const TagName = "a";
type TagName = typeof TagName;

/** Returns props for the element that shows and positions a hovercard. */
export function useHovercardAnchor<T extends ValidComponent = TagName>(
  props?: HovercardAnchorProps<T>,
): Props<T>;
export function useHovercardAnchor(props: HovercardAnchorProps = {}) {
  const context = useHovercardProviderContext();

  return useHovercardTrigger<TagName>(
    merge(props, {
      get store() {
        const store = props.store ?? context;
        invariant(
          store,
          process.env.NODE_ENV !== "production" &&
            "HovercardAnchor must receive a `store` prop or be wrapped in a HovercardProvider component.",
        );

        return store;
      },
      setAnchorElement: true,
    }),
    TagName,
  );
}

/** Renders the element that shows and positions a hovercard. */
export function HovercardAnchor<T extends ValidComponent = TagName>(
  props: HovercardAnchorProps<T>,
) {
  return createInstance(
    TagName,
    useHovercardAnchor(props as HovercardAnchorProps),
  );
}

export interface HovercardAnchorOptions<
  T extends ValidComponent = TagName,
> extends Omit<
  HovercardTriggerOptions<T>,
  "store" | "setAnchorElement" | "showOnScrollHover" | "blockHoverAfterHide"
> {
  store?: HovercardStore;
}

export type HovercardAnchorProps<T extends ValidComponent = TagName> = Props<
  T,
  HovercardAnchorOptions<T>
>;

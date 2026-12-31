import { useStoreState } from "@ariakit/solid-store";
import { createInstance } from "@ariakit/solid-utils";
import type { Options, Props } from "@ariakit/solid-utils";
import { invariant } from "@ariakit/utils";
import type { ValidComponent } from "@solidjs/web";
import { merge, omit } from "solid-js";
import { getBasePlacement } from "./__utils.ts";
import { usePopoverContext } from "./popover-context.tsx";
import type { PopoverStore, PopoverStoreState } from "./popover-store.ts";

const TagName = "span";
type TagName = typeof TagName;

const pointsMap = {
  top: "4,10 8,6 12,10",
  right: "6,4 10,8 6,12",
  bottom: "4,6 8,10 12,6",
  left: "10,4 6,8 10,12",
};

/**
 * Returns props for a disclosure arrow pointing toward the preferred placement.
 */
export function usePopoverDisclosureArrow<T extends ValidComponent = TagName>(
  props?: PopoverDisclosureArrowProps<T>,
): Props<T>;
export function usePopoverDisclosureArrow(
  props: PopoverDisclosureArrowProps = {},
) {
  const context = usePopoverContext();
  const placement = useStoreState(() => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "PopoverDisclosureArrow must be wrapped in a PopoverDisclosure component.",
    );

    return store;
  }, "placement");

  const points = () =>
    pointsMap[getBasePlacement(props.placement ?? placement())];

  return merge(omit(props, "store", "placement"), {
    get "aria-hidden"() {
      return props["aria-hidden"] ?? "true";
    },
    get children() {
      return (
        props.children ?? (
          <svg
            display="block"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width={1.5}
            viewBox="0 0 16 16"
            height="1em"
            width="1em"
          >
            <polyline points={points()} />
          </svg>
        )
      );
    },
    get style(): PopoverDisclosureArrowProps["style"] {
      const style = props.style;
      if (typeof style === "string") {
        return `width:1em;height:1em;pointer-events:none;${style}`;
      }

      return {
        width: "1em",
        height: "1em",
        "pointer-events": "none",
        ...style,
      };
    },
  });
}

/** Renders an arrow inside a popover disclosure. */
export function PopoverDisclosureArrow<T extends ValidComponent = TagName>(
  props: PopoverDisclosureArrowProps<T>,
) {
  return createInstance(
    TagName,
    usePopoverDisclosureArrow(props as PopoverDisclosureArrowProps),
  );
}

export interface PopoverDisclosureArrowOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {
  /** Defaults to the nearest disclosure or provider's store. */
  store?: PopoverStore;
  /** Overrides the direction inferred from the store. */
  placement?: PopoverStoreState["placement"];
}

export type PopoverDisclosureArrowProps<T extends ValidComponent = TagName> =
  Props<T, PopoverDisclosureArrowOptions<T>>;

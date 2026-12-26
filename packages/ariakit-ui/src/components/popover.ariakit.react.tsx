import * as ak from "@ariakit/react";
import type { VariantProps } from "clava";
import { splitProps } from "clava";
import { XIcon } from "lucide-react";
import { useMemo } from "react";
import type { ComponentProps, HTMLAttributes } from "react";
import { hasContent } from "../react-utils/create-render.react.ts";
import { useScroller } from "../react-utils/use-scroller.react.ts";
import {
  popover,
  popoverDescription,
  popoverDisclosure,
  popoverDismiss,
  popoverHeading,
  popoverPositioner,
  popoverScroller,
} from "../styles/popover.ts";
import { ButtonSlot } from "./button.ariakit.react.tsx";

export interface PopoverProviderProps extends ak.PopoverProviderProps {}

/**
 * Shares open state and anchor position with a popover.
 * @example
 * <PopoverProvider>
 *   <PopoverDisclosure>Details</PopoverDisclosure>
 *   <Popover aria-label="Project details">
 *     <p>The project is ready.</p>
 *   </Popover>
 * </PopoverProvider>
 */
export function PopoverProvider(props: PopoverProviderProps) {
  return <ak.PopoverProvider {...props} />;
}

export interface PopoverDisclosureProps
  extends ak.PopoverDisclosureProps, VariantProps<typeof popoverDisclosure> {}

/**
 * Renders the button that opens and anchors its popover.
 * @example
 * <PopoverProvider>
 *   <PopoverDisclosure>Details</PopoverDisclosure>
 *   <Popover aria-label="Project details">
 *     <p>The project is ready.</p>
 *   </Popover>
 * </PopoverProvider>
 */
export function PopoverDisclosure(props: PopoverDisclosureProps) {
  const [variantProps, rest] = splitProps(props, popoverDisclosure);
  return (
    <ak.PopoverDisclosure {...popoverDisclosure.jsx(variantProps)} {...rest} />
  );
}

export interface PopoverProps
  extends
    ak.PopoverProps,
    VariantProps<typeof popover>,
    VariantProps<typeof popoverPositioner> {}

/**
 * Renders a popup anchored to its disclosure, with an 8px gutter by default. An
 * arrow adds its own offset to the gutter. With `portal`, or with `modal` by
 * default, it renders outside a `Shell`, so it doesn't take the text size of
 * the shell. Set the size on the popover, such as with `className="text-sm"`. A
 * hidden popover keeps its elements in the page, so set `unmountOnHide` when it
 * repeats, such as a menu in each row of a table, or when it holds much
 * content.
 * @example
 * <PopoverProvider>
 *   <PopoverDisclosure>Details</PopoverDisclosure>
 *   <Popover aria-label="Project details">
 *     <p>The project is ready.</p>
 *   </Popover>
 * </PopoverProvider>
 */
export function Popover({ gutter = 8, wrapperProps, ...props }: PopoverProps) {
  const [variantProps, positionerProps, rest] = splitProps(
    props,
    popover,
    popoverPositioner,
  );
  const positioner = usePopoverPositionerProps(positionerProps, wrapperProps);
  return (
    <ak.Popover
      gutter={gutter}
      wrapperProps={positioner}
      {...popover.jsx(variantProps)}
      {...rest}
    />
  );
}

/**
 * Returns the `wrapperProps` of a popup with the `popoverPositioner` style
 * recipe, so its variants style the element that Ariakit positions. The
 * `className` and `style` of the caller's `wrapperProps` come after it.
 * @example
 * const wrapperProps = usePopoverPositionerProps({ $slide: true });
 * <ak.Hovercard wrapperProps={wrapperProps} />;
 */
export function usePopoverPositionerProps(
  { $slide }: VariantProps<typeof popoverPositioner>,
  wrapperProps?: HTMLAttributes<HTMLDivElement>,
) {
  return useMemo(() => {
    const styles = popoverPositioner.jsx({
      $slide,
      className: wrapperProps?.className,
      style: wrapperProps?.style,
    });
    return { ...wrapperProps, ...styles };
  }, [$slide, wrapperProps]);
}

export interface PopoverArrowProps extends ak.PopoverArrowProps {}

/**
 * Renders an arrow that points from the popover to its anchor.
 * @example
 * <PopoverProvider>
 *   <PopoverDisclosure>Details</PopoverDisclosure>
 *   <Popover aria-label="Project details">
 *     <PopoverArrow />
 *     <p>The project is ready.</p>
 *   </Popover>
 * </PopoverProvider>
 */
export function PopoverArrow(props: PopoverArrowProps) {
  return <ak.PopoverArrow {...props} />;
}

export interface PopoverHeadingProps
  extends ak.PopoverHeadingProps, VariantProps<typeof popoverHeading> {}

/**
 * Renders a heading that gives its popover an accessible name.
 * @example
 * <PopoverProvider>
 *   <PopoverDisclosure>Details</PopoverDisclosure>
 *   <Popover>
 *     <PopoverHeading>Project details</PopoverHeading>
 *     <p>The project is ready.</p>
 *   </Popover>
 * </PopoverProvider>
 */
export function PopoverHeading(props: PopoverHeadingProps) {
  const [variantProps, rest] = splitProps(props, popoverHeading);
  return <ak.PopoverHeading {...popoverHeading.jsx(variantProps)} {...rest} />;
}

export interface PopoverDescriptionProps
  extends ak.PopoverDescriptionProps, VariantProps<typeof popoverDescription> {}

/**
 * Renders text that describes its popover to assistive technology.
 * @example
 * <PopoverProvider>
 *   <PopoverDisclosure>Archive</PopoverDisclosure>
 *   <Popover aria-label="Archive project">
 *     <PopoverDescription>You can restore it later.</PopoverDescription>
 *     <PopoverDismiss>Cancel</PopoverDismiss>
 *   </Popover>
 * </PopoverProvider>
 */
export function PopoverDescription(props: PopoverDescriptionProps) {
  const [variantProps, rest] = splitProps(props, popoverDescription);
  return (
    <ak.PopoverDescription
      {...popoverDescription.jsx(variantProps)}
      {...rest}
    />
  );
}

export interface PopoverDismissProps
  extends ak.PopoverDismissProps, VariantProps<typeof popoverDismiss> {}

/**
 * Renders a button that closes its popover. Without children, it shows an icon
 * in a square button named "Dismiss popup".
 * @example
 * <PopoverProvider>
 *   <PopoverDisclosure>Details</PopoverDisclosure>
 *   <Popover aria-label="Project details">
 *     <PopoverDismiss />
 *     <p>The project is ready.</p>
 *   </Popover>
 * </PopoverProvider>
 */
export function PopoverDismiss({ children, ...props }: PopoverDismissProps) {
  const [variantProps, rest] = splitProps(props, popoverDismiss);
  // For empty children, use a slot to keep the button square. The decorative
  // icon can't name the button, so provide a fallback label.
  const iconOnly = !hasContent(children);
  const fallbackLabel = iconOnly ? "Dismiss popup" : undefined;
  return (
    <ak.PopoverDismiss
      {...popoverDismiss.jsx(variantProps)}
      {...rest}
      // Preserve the fallback when the caller passes undefined.
      aria-label={rest["aria-label"] ?? fallbackLabel}
    >
      {iconOnly ? (
        <ButtonSlot>
          <XIcon />
        </ButtonSlot>
      ) : (
        children
      )}
    </ak.PopoverDismiss>
  );
}

export interface PopoverScrollerProps
  extends ComponentProps<"div">, VariantProps<typeof popoverScroller> {}

/**
 * Renders the scroll area of a popover with long content. Give the popover a
 * maximum height and a flex column layout so the area can shrink. While it
 * overflows and holds only text, keyboard users can focus it to scroll it, with
 * the name of the popover unless it has one of its own.
 * @example
 * <PopoverProvider>
 *   <PopoverDisclosure>Details</PopoverDisclosure>
 *   <Popover
 *     aria-label="Project details"
 *     className="flex flex-col max-h-(--popover-available-height)"
 *   >
 *     <PopoverScroller>
 *       <p>The project is ready.</p>
 *     </PopoverScroller>
 *   </Popover>
 * </PopoverProvider>
 */
export function PopoverScroller(props: PopoverScrollerProps) {
  const [variantProps, rest] = splitProps(props, popoverScroller);
  const scrollerProps = useScroller(rest, { name: "dialog" });
  return <div {...popoverScroller.jsx(variantProps)} {...scrollerProps} />;
}

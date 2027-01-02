import * as ak from "@ariakit/react";
import type { VariantProps } from "clava";
import { splitProps } from "clava";
import * as React from "react";
import {
  createOptionalRender,
  hasContent,
} from "../react-utils/create-render.react.ts";
import {
  TruncationContext,
  useTruncationRegistry,
} from "../react-utils/use-truncation.react.ts";
import { popoverPositioner } from "../styles/popover.ts";
import {
  tooltip,
  tooltipArrow,
  tooltipSlot,
  tooltipText,
} from "../styles/tooltip.ts";
import { getMarqueeSpeed } from "../utils/marquee.ts";
import { usePopoverPositionerProps } from "./popover.ariakit.react.tsx";

type TooltipProviderPropKey =
  | "store"
  | "open"
  | "setOpen"
  | "defaultOpen"
  | "placement"
  | "timeout"
  | "showTimeout"
  | "hideTimeout"
  | "skipTimeout";

export interface TooltipProps
  extends
    Omit<TooltipPopoverProps, "children" | "content" | TooltipProviderPropKey>,
    Pick<ak.TooltipProviderProps, TooltipProviderPropKey> {
  /**
   * The anchor: one element that spreads the props it receives and forwards its
   * ref, such as `Button`. For a disabled anchor, use `accessibleWhenDisabled`
   * so it can still receive focus and hover. An element that ignores the props
   * never shows the tooltip, with no warning.
   */
  children: React.ReactElement;
  /**
   * The tooltip text, as a string or inline nodes such as `strong`. It renders
   * in a `TooltipText`. Empty text, such as `null`, `false`, a blank string, or
   * an empty list, turns the tooltip off. The anchor stays mounted when its
   * text becomes empty or stops being empty, so it keeps its state. It also
   * keeps focus if it's focusable without a tooltip, such as a button or a
   * link. A `TruncatedText` in the anchor also turns the tooltip off while its
   * text shows in full. While it is cut off, the tooltip uses the popover
   * surface with an edge, as with `$invert={false}`, unless `$invert` is set. A
   * `TruncatedText` with `marquee` moves its text while the tooltip would show,
   * and the tooltip then shows no popup, unless another `TruncatedText` in the
   * anchor is cut off and can't move.
   */
  text?: React.ReactNode;
  /**
   * A slot before the text, such as an icon, as a `TooltipSlot` element or
   * `TooltipSlot` props. It shows only with `text`.
   */
  startSlot?: React.ReactElement | TooltipSlotProps;
  /**
   * A slot after the text, such as a keyboard shortcut or a badge, as a
   * `TooltipSlot` element or `TooltipSlot` props. It shows only with `text`.
   * For a shortcut, use a `text` slot with a `Kbd`, and give the anchor
   * `aria-keyshortcuts` too.
   */
  endSlot?: React.ReactElement | TooltipSlotProps;
  /**
   * An arrow that points to the anchor, as `true`, an element, or
   * `TooltipArrow` props. Omitted by default.
   */
  arrow?: boolean | React.ReactElement | TooltipArrowProps;
}

/**
 * Shows a tooltip for its child element, which becomes the anchor. Other props
 * go to the `TooltipPopover`, so `className` and variant props style the
 * tooltip, and store props such as `placement` go to the tooltip store. The
 * tooltip is visual only, so the anchor needs its own accessible name, such as
 * `aria-label` on an icon button.
 * @example
 * <Tooltip text="Save changes">
 *   <Button>Save</Button>
 * </Tooltip>
 * @example
 * <Tooltip
 *   text="Bold"
 *   endSlot={
 *     <TooltipSlot $kind="text">
 *       <Kbd>⌘B</Kbd>
 *     </TooltipSlot>
 *   }
 * >
 *   <Button aria-label="Bold" aria-keyshortcuts="Meta+B">…</Button>
 * </Tooltip>
 */
export function Tooltip({
  children,
  text,
  startSlot,
  endSlot,
  arrow,
  store,
  open,
  setOpen,
  defaultOpen,
  placement,
  timeout,
  showTimeout,
  hideTimeout,
  skipTimeout,
  ...props
}: TooltipProps) {
  const truncation = useTruncationRegistry();
  // A TruncatedText in the anchor keeps the tooltip off while none of its text
  // is cut off.
  const hasText = hasContent(text) && truncation.truncated !== false;
  // Pass the store directly. A provider would also capture nested disclosures
  // and make them open the tooltip instead of their own dialog or popover.
  const tooltipStore = ak.useTooltipStore({
    store,
    // Close on text removal so restoring text won't reopen the tooltip. Forcing
    // an externally controlled store closed can loop if its owner keeps it
    // open.
    open: hasText || store ? open : false,
    setOpen,
    defaultOpen,
    placement,
    timeout,
    showTimeout,
    hideTimeout,
    skipTimeout,
  });
  const { setTruncation, distance } = truncation;
  // A marquee starts after the tooltip delay. Subscribe only movable text to
  // open state to avoid rerendering other tooltips on every toggle.
  const tooltipOpen = ak.useStoreState(
    distance ? tooltipStore : undefined,
    "open",
  );
  const showDelay = ak.useStoreState(
    tooltipStore,
    (state) => state.showTimeout ?? state.timeout,
  );
  const truncationContext = React.useMemo(
    () => ({
      setTruncation,
      moving: !!tooltipOpen,
      speed: getMarqueeSpeed(distance, showDelay),
    }),
    [setTruncation, tooltipOpen, distance, showDelay],
  );
  const arrowElement = createOptionalRender(
    TooltipArrow,
    arrow === true ? {} : arrow,
  );
  return (
    <>
      {/* Keep the anchor mounted to preserve focus across text changes.
          Ignore hover and focus without text so other tooltips and delays
          stay intact. */}
      <TruncationContext.Provider value={truncationContext}>
        <ak.TooltipAnchor
          store={tooltipStore}
          render={children}
          focusable={hasText}
          showOnHover={hasText}
        />
      </TruncationContext.Provider>
      {hasText && (
        <TooltipPopover
          store={tooltipStore}
          // The full text of a TruncatedText extends the text on the page, so
          // it keeps the popover surface and edge instead of a label that
          // inverts the page colors.
          $invert={truncation.truncated ? false : undefined}
          // Hide the popup while all clipped text scrolls. Keep it mounted so
          // pointer exit, blur, and Escape still close it and reset the
          // marquee.
          hidden={truncation.moves || undefined}
          {...props}
        >
          {arrowElement}
          {createOptionalRender(TooltipSlot, startSlot)}
          <TooltipText>{text}</TooltipText>
          {createOptionalRender(TooltipSlot, endSlot)}
        </TooltipPopover>
      )}
    </>
  );
}

export interface TooltipProviderProps extends ak.TooltipProviderProps {}

/**
 * Shares visibility and anchor state between a tooltip and its anchor. Several
 * anchors can share one popover, which reads the active one from the
 * `anchorElement` state of the store. An attribute of that element has the
 * value from before the last render. Keep text that changes while the tooltip
 * shows in React state, and find it with the `id` of the anchor.
 * @example
 * <TooltipProvider>
 *   <TooltipAnchor render={<button type="button" />}>Save</TooltipAnchor>
 *   <TooltipPopover>Save changes</TooltipPopover>
 * </TooltipProvider>
 */
export function TooltipProvider(props: TooltipProviderProps) {
  return <ak.TooltipProvider {...props} />;
}

export interface TooltipAnchorProps extends ak.TooltipAnchorProps {}

/**
 * Shows its tooltip when the anchor receives hover or keyboard focus.
 * @example
 * <TooltipProvider>
 *   <TooltipAnchor render={<button type="button" />}>Save</TooltipAnchor>
 *   <TooltipPopover>Save changes</TooltipPopover>
 * </TooltipProvider>
 */
export function TooltipAnchor(props: TooltipAnchorProps) {
  return <ak.TooltipAnchor {...props} />;
}

export interface TooltipPopoverProps
  extends
    ak.TooltipProps,
    VariantProps<typeof tooltip>,
    VariantProps<typeof popoverPositioner> {}

/**
 * Renders the tooltip popup: a short label or description for its anchor. It is
 * not a dialog, so keep interactive content out of it. It unmounts while
 * hidden, unless `unmountOnHide` is `false`.
 * @example
 * <TooltipProvider>
 *   <TooltipAnchor render={<button type="button" />}>Save</TooltipAnchor>
 *   <TooltipPopover>Save changes</TooltipPopover>
 * </TooltipProvider>
 */
export function TooltipPopover({
  unmountOnHide = true,
  wrapperProps,
  ...props
}: TooltipPopoverProps) {
  const [variantProps, positionerProps, rest] = splitProps(
    props,
    tooltip,
    popoverPositioner,
  );
  const positioner = usePopoverPositionerProps(positionerProps, wrapperProps);
  return (
    <ak.Tooltip
      unmountOnHide={unmountOnHide}
      wrapperProps={positioner}
      {...tooltip.jsx(variantProps)}
      {...rest}
    />
  );
}

export interface TooltipArrowProps
  extends ak.TooltipArrowProps, VariantProps<typeof tooltipArrow> {}

/**
 * Renders an arrow that points from the tooltip to its anchor. It stays clear
 * of the rounded corners of the tooltip.
 * @example
 * <TooltipProvider>
 *   <TooltipAnchor render={<button type="button" />}>Save</TooltipAnchor>
 *   <TooltipPopover>
 *     <TooltipArrow />
 *     Save changes
 *   </TooltipPopover>
 * </TooltipProvider>
 */
export function TooltipArrow(props: TooltipArrowProps) {
  const [variantProps, rest] = splitProps(props, tooltipArrow);
  return <ak.TooltipArrow {...tooltipArrow.jsx(variantProps)} {...rest} />;
}

export interface TooltipSlotProps
  extends ak.RoleProps<"span">, VariantProps<typeof tooltipSlot> {}

/**
 * Renders an icon, badge, keyboard key, or short text beside the tooltip text,
 * like a slot of a control. For a keyboard shortcut, put a `Kbd` in a `text`
 * slot. Put the text beside it in a `TooltipText`. The tooltip is visual only,
 * so give the anchor `aria-keyshortcuts` too.
 * @example
 * <TooltipPopover>
 *   <TooltipText>Bold</TooltipText>
 *   <TooltipSlot $kind="text">
 *     <Kbd>⌘B</Kbd>
 *   </TooltipSlot>
 * </TooltipPopover>
 */
export function TooltipSlot(props: TooltipSlotProps) {
  const [variantProps, rest] = splitProps(props, tooltipSlot);
  return <ak.Role.span {...tooltipSlot.jsx(variantProps)} {...rest} />;
}

export interface TooltipTextProps
  extends ak.RoleProps<"span">, VariantProps<typeof tooltipText> {}

/**
 * Renders the tooltip text beside its slots. Inline elements, such as `strong`,
 * stay on its lines, and a line-tall slot sits at least as far from it as from
 * the side of the tooltip. `Tooltip` renders its `text` in it.
 * @example
 * <TooltipPopover>
 *   <TooltipSlot>
 *     <IconCheck aria-hidden />
 *   </TooltipSlot>
 *   <TooltipText>Copied</TooltipText>
 * </TooltipPopover>
 */
export function TooltipText(props: TooltipTextProps) {
  const [variantProps, rest] = splitProps(props, tooltipText);
  return <ak.Role.span {...tooltipText.jsx(variantProps)} {...rest} />;
}

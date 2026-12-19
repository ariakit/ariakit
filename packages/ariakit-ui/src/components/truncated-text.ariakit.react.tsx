import * as ak from "@ariakit/react";
import { useMergeRefs, useSafeLayoutEffect } from "@ariakit/react-utils";
import { setCSSProperty } from "@ariakit/utils";
import type { VariantProps } from "clava";
import { splitProps } from "clava";
import * as React from "react";
import { useTruncation } from "../react-utils/use-truncation.react.ts";
import {
  truncatedText,
  truncatedTextMarquee,
} from "../styles/truncated-text.ts";

export interface TruncatedTextProps
  extends ak.RoleProps<"span">, VariantProps<typeof truncatedText> {
  /**
   * Moves the text toward its start, so its end shows, in place of the popup of
   * a `Tooltip` around it. While the tooltip would show and the element cuts
   * the text off at the end of the line, the text moves once to its end and
   * stays there. When the tooltip would hide, the text goes back to its start.
   * The tooltip delay is the rest before the text moves.
   *
   * The text moves at a steady speed, the same for every `TruncatedText` in the
   * anchor, so a text with less to show stops first. All of them move faster
   * when the tooltip delay and the longest move would take more than 5 seconds,
   * so that they end within 5 seconds. The faster speed still gives the longest
   * move at least a second, so after a tooltip delay longer than 4 seconds, the
   * move can end later. The tooltip shows its popup only while a text in the
   * anchor is cut off and can't move. With reduced motion, the text doesn't
   * move, and the tooltip shows. Text that the element cuts off by lines, such
   * as with `line-clamp-*`, doesn't move. Outside a `Tooltip`, the text doesn't
   * move.
   *
   * The children move in a span inside the element, so the element must hold
   * the text as its children, not through its `render` element.
   * @default false
   */
  marquee?: boolean;
}

/**
 * Renders text that its element can cut off. In the anchor of a `Tooltip`, the
 * tooltip shows only while the text is cut off. The element that it renders
 * cuts the text off, such as with `truncate`, `line-clamp-*`, or a `$truncate`
 * variant. It can be the anchor itself or text inside it, such as the label of
 * a link. Set `$fade` to fade the end of the line instead of an ellipsis, and
 * `marquee` to move the text so its end shows in place of the tooltip.
 * @example
 * <Tooltip text="Design review notes">
 *   <TruncatedText render={<Link href="#notes" className="block truncate" />}>
 *     Design review notes
 *   </TruncatedText>
 * </Tooltip>
 * @example
 * <Tooltip text="Regional operations">
 *   <BreadcrumbLink href="#regional" item={false}>
 *     <TruncatedText render={<BreadcrumbLabel $truncate />}>
 *       Regional operations
 *     </TruncatedText>
 *   </BreadcrumbLink>
 * </Tooltip>
 * @example
 * <Tooltip text="Quarterly planning notes">
 *   <Button>
 *     <TruncatedText $fade marquee render={<ButtonLabel />}>
 *       Quarterly planning notes
 *     </TruncatedText>
 *   </Button>
 * </Tooltip>
 */
export function TruncatedText({
  ref,
  marquee = false,
  children,
  ...props
}: TruncatedTextProps) {
  const [variantProps, rest] = splitProps(props, truncatedText);
  const [element, setElement] = React.useState<HTMLElement | null>(null);
  const [wrapper, setWrapper] = React.useState<HTMLElement | null>(null);
  const mergedRef = useMergeRefs(setElement, ref);
  const fade = !!variantProps.$fade;
  // The fade applies only while the text is cut off.
  const { truncated, overflow } = useTruncation(element, {
    measure: fade,
    marquee: wrapper,
  });

  // The fade at the end of the line is never wider than the part that the
  // element cuts off.
  useSafeLayoutEffect(() => {
    if (!fade) return;
    if (!truncated) return;
    return setCSSProperty(
      element,
      "--truncated-text-overflow",
      `${overflow}px`,
    );
  }, [element, fade, truncated, overflow]);

  return (
    <ak.Role.span
      data-truncated={truncated || undefined}
      {...truncatedText.jsx(variantProps)}
      {...rest}
      ref={mergedRef}
    >
      {marquee && children != null ? (
        <span ref={setWrapper} {...truncatedTextMarquee.jsx()}>
          {children}
        </span>
      ) : (
        children
      )}
    </ak.Role.span>
  );
}

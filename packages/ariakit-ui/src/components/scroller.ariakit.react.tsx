import * as ak from "@ariakit/react";
import { useMergeRefs } from "@ariakit/react-utils";
import type { VariantProps } from "clava";
import { splitProps } from "clava";
import { useState } from "react";
import { useScroller } from "../react-utils/use-scroller.react.ts";
import { useStickToEnd } from "../react-utils/use-stick-to-end.react.ts";
import { scroller } from "../styles/scroller.ts";

export interface ScrollerProps
  extends ak.RoleProps<"div">, VariantProps<typeof scroller> {
  /**
   * Keeps the area at its end while its content grows, such as a chat log or a
   * console. It starts at the end, and it lets go when the person scrolls away
   * to read. When they come back to the end, it follows again. The end is the
   * bottom, or the end of the line with `$scrollAxis="x"`. While the area
   * follows its end, it has the `data-at-end` attribute, so CSS can show a
   * button that goes to the end only without it. Give a chat log `role="log"`.
   * @default false
   */
  stickToEnd?: boolean;
}

/**
 * Renders an area whose content scrolls, with native scrollbars. While it
 * overflows and holds only text, it's a tab stop with the `group` role, so
 * keyboard users can scroll it in every browser. Give it a name with
 * `aria-label` or `aria-labelledby`, which screen readers announce then. An
 * area that holds a link or a control is no tab stop, because focus inside it
 * scrolls it too.
 * @example
 * <Scroller aria-label="Activity" $maxHeight="20rem" $scrollFade>
 *   <ul>
 *     <li>Deploy finished</li>
 *     <li>Build cache cleared</li>
 *   </ul>
 * </Scroller>
 * @example
 * <Scroller role="log" aria-label="Messages" $maxHeight="24rem" stickToEnd>
 *   {messages.map((message) => (
 *     <p key={message.id}>{message.text}</p>
 *   ))}
 * </Scroller>
 */
export function Scroller({ stickToEnd, ref, ...props }: ScrollerProps) {
  const [variantProps, rest] = splitProps(props, scroller);
  const [element, setElement] = useState<HTMLElement | null>(null);
  const mergedRef = useMergeRefs(ref, setElement);
  const { $scrollAxis } = scroller.getVariants(variantProps);
  const atEnd = useStickToEnd(element, {
    enabled: stickToEnd,
    axis: $scrollAxis === "x" ? "x" : "y",
  });
  const scrollerProps = useScroller({ ...rest, ref: mergedRef });
  return (
    <ak.Role.div
      data-at-end={atEnd || undefined}
      {...scroller.jsx(variantProps)}
      {...scrollerProps}
    />
  );
}

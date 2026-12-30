import * as ak from "@ariakit/react";
import type { VariantProps } from "clava";
import { splitProps } from "clava";
import { frame } from "../styles/frame.ts";

export interface FrameProps
  extends ak.RoleProps<"div">, VariantProps<typeof frame> {}

/**
 * Renders a frame with padding, borders, and corners that follow parent frames.
 * Use `$layer` to add a background surface.
 * @example
 * <Frame $p={3} $rounded="lg" $border>
 *   <p>Project details</p>
 * </Frame>
 * @example
 * // A box in a card takes the edge of the card, and its surface stands apart
 * // from the card in both color schemes: darker on a light card and lighter on
 * // a dark card. `$darken` makes it darker in both schemes.
 * <Frame $layer $border $rounded="2xl" $p={5}>
 *   <Frame $layer $border="inherit" $lightnessOffset $rounded="xl" $p={3}>
 *     <p>Visa ending in 4242</p>
 *   </Frame>
 * </Frame>
 */
export function Frame(props: FrameProps) {
  const [variantProps, rest] = splitProps(props, frame);
  return <ak.Role.div {...frame.jsx(variantProps)} {...rest} />;
}

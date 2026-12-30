import * as ak from "@ariakit/react";
import type { VariantProps } from "clava";
import { splitProps } from "clava";
import { floatingFrame } from "../styles/floating-frame.ts";

export interface FloatingFrameProps
  extends ak.RoleProps<"div">, VariantProps<typeof floatingFrame> {}

/**
 * Renders a frame with the look of a popover that stays on the page, such as a
 * floating toolbar, a bar of actions for selected items, or map controls. It
 * doesn't position itself, so give it a position with a class, such as
 * `absolute` or `sticky`.
 * @example
 * <FloatingFrame $p={1} $gap $rounded="full" className="flex">
 *   <Button>Archive</Button>
 *   <Button>Delete</Button>
 * </FloatingFrame>
 */
export function FloatingFrame(props: FloatingFrameProps) {
  const [variantProps, rest] = splitProps(props, floatingFrame);
  return <ak.Role.div {...floatingFrame.jsx(variantProps)} {...rest} />;
}

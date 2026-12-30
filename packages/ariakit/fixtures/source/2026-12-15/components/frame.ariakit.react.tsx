import type { VariantProps } from "clava";
import { splitProps } from "clava";
import type { ComponentProps } from "react";
import { frame } from "../styles/frame.ts";

export interface FrameProps
  extends ComponentProps<"div">, VariantProps<typeof frame> {}

/** A box around some content. */
export function Frame(props: FrameProps) {
  const [variantProps, rest] = splitProps(props, frame);
  return <div {...frame.jsx(variantProps)} {...rest} />;
}

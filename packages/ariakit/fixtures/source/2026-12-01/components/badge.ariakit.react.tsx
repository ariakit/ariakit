import type { VariantProps } from "clava";
import { splitProps } from "clava";
import type { ComponentProps } from "react";
import { badge } from "../styles/badge.ts";
import { getTitle } from "../utils/title.ts";

export interface BadgeProps
  extends ComponentProps<"div">, VariantProps<typeof badge> {}

/** A short label. */
export function Badge(props: BadgeProps) {
  const [variantProps, rest] = splitProps(props, badge);
  const title = getTitle("badge");
  return <div title={title} {...badge.jsx(variantProps)} {...rest} />;
}

import type { VariantProps } from "clava";
import { splitProps } from "clava";
import type { ComponentProps } from "react";
import { card } from "../styles/card.ts";

export interface CardProps
  extends ComponentProps<"div">, VariantProps<typeof card> {}

/** A box with a shadow. */
export function Card(props: CardProps) {
  const [variantProps, rest] = splitProps(props, card);
  return <div {...card.jsx(variantProps)} {...rest} />;
}

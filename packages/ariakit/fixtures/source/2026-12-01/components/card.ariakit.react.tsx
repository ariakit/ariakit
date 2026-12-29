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

export interface CardTitleProps extends ComponentProps<"h2"> {}

/** The title of a card. */
export function CardTitle(props: CardTitleProps) {
  return <h2 {...props} />;
}

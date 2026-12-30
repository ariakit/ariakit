import type { ComponentProps } from "react";

export interface CardTitleProps extends ComponentProps<"h2"> {}

/** The title of a card. */
export function CardTitle(props: CardTitleProps) {
  return <h2 data-title="" {...props} />;
}

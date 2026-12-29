import type { VariantProps } from "clava";
import { splitProps } from "clava";
import type { ComponentProps } from "react";
import { button } from "../styles/button.ts";

export interface ButtonProps
  extends ComponentProps<"button">, VariantProps<typeof button> {}

/**
 * A button that people can press.
 *
 * With `aria-pressed`, use `ui-pressed:` for the styles of the pressed one.
 */
export function Button(props: ButtonProps) {
  const [variantProps, rest] = splitProps(props, button);
  return <button type="button" {...button.jsx(variantProps)} {...rest} />;
}

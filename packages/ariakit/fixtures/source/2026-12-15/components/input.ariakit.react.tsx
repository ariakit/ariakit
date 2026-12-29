import type { VariantProps } from "clava";
import { splitProps } from "clava";
import type { ComponentProps, ReactNode } from "react";
import { useLabel } from "../react-utils/use-label.react.ts";
import { input } from "../styles/input.ts";

export interface InputProps
  extends ComponentProps<"input">, VariantProps<typeof input> {
  label: ReactNode;
}

/** A text field with a label. */
export function Input({ label, ...props }: InputProps) {
  const id = useLabel();
  const [variantProps, rest] = splitProps(props, input);
  return (
    <div>
      <span id={id}>{label}</span>
      <input aria-labelledby={id} {...input.jsx(variantProps)} {...rest} />
    </div>
  );
}

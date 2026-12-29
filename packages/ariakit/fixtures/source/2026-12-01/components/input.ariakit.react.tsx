import type { VariantProps } from "clava";
import { splitProps } from "clava";
import type { ComponentProps, ReactNode } from "react";
import { useLabel } from "../react-utils/use-label.react.ts";
import { input, inputHint } from "../styles/input.ts";

export interface InputProps
  extends ComponentProps<"input">, VariantProps<typeof input> {
  label: ReactNode;
}

/** A text field with a label. */
export function Input({ label, ...props }: InputProps) {
  const id = useLabel();
  const [variantProps, rest] = splitProps(props, input);
  return (
    <label id={id}>
      {label}
      <input aria-labelledby={id} {...input.jsx(variantProps)} {...rest} />
    </label>
  );
}

export interface InputHintProps
  extends ComponentProps<"p">, VariantProps<typeof inputHint> {}

/** The text below a field. */
export function InputHint(props: InputHintProps) {
  return <p {...inputHint.jsx({})} {...props} />;
}

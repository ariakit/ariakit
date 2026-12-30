import type { VariantProps } from "clava";
import { splitProps } from "clava";
import type { ComponentProps } from "react";
import { control } from "../styles/control.ts";
import { getToneName } from "../utils/tone.ts";

// The component `note` of the version before had a helper with this name.
function getTone(isDisabled = false) {
  return isDisabled ? getToneName("select") : undefined;
}

export interface SelectProps
  extends ComponentProps<"select">, VariantProps<typeof control> {}

/** A list of options. */
export function Select(props: SelectProps) {
  const [variantProps, rest] = splitProps(props, control);
  const tone = getTone(props.disabled);
  return <select data-tone={tone} {...control.jsx(variantProps)} {...rest} />;
}

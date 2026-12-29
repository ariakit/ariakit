import type { ComponentProps } from "react";
import { getToneName } from "../utils/tone.ts";

export interface TipProps extends ComponentProps<"p"> {}

/** A short advice. */
export function Tip(props: TipProps) {
  return <p data-tone={getToneName("tip")} {...props} />;
}

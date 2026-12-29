import type { ComponentProps } from "react";
import { getTitle } from "../utils/title.ts";

export interface TipProps extends ComponentProps<"p"> {}

function getTipTone() {
  return "calm";
}

/** A short advice. */
export function Tip(props: TipProps) {
  return <p title={getTitle("tip")} data-tone={getTipTone()} {...props} />;
}

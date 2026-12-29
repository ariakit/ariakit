import { cv } from "clava";
import { frame } from "./frame.ts";

/** The styles of a badge. */
export const badge = cv({
  extend: [frame],
  class: "text-sm",
});

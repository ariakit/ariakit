import { cv } from "clava";
import { frame } from "./frame.ts";

/** The styles of a card. */
export const card = cv({
  extend: [frame],
  class: "shadow-sm",
});

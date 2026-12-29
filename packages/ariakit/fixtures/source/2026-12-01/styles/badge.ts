import { cv } from "clava";
import { frame } from "./frame.ts";

// Another name of the same style recipe.
const surface = frame;

const label = cv({
  extend: [surface],
  class: "font-medium",
});

/** The styles of a badge. */
export const badge = cv({
  extend: [label],
  class: "text-sm",
});

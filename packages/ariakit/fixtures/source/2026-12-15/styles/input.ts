import { cv } from "clava";
import { control } from "./control.ts";

/** The styles of a text field. */
export const input = cv({
  extend: [control],
  class: "ui-input",
});

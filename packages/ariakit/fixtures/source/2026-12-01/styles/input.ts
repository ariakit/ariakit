import { cv } from "clava";
import { control } from "./control.ts";

/** The styles of a text field. */
export const input = cv({
  extend: [control],
  class: "ui-input",
});

/** The styles of the text below a field. */
export const inputHint = cv({
  class: "ui-input-hint",
});

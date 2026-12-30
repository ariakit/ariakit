import type { ComponentProps } from "react";
import { getTitle } from "../utils/title.ts";

function getTone(isUrgent = false) {
  return isUrgent ? "alert" : "note";
}

export interface NoteProps extends ComponentProps<"p"> {
  isUrgent?: boolean;
}

/** A text next to the content. */
export function Note({ isUrgent, ...props }: NoteProps) {
  const role = getTone(isUrgent);
  return <p role={role} title={getTitle("note")} {...props} />;
}

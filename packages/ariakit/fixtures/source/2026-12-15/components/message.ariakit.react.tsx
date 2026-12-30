import type { ComponentProps } from "react";

export interface NoteProps extends ComponentProps<"p"> {
  isUrgent?: boolean;
}

/** A text next to the content. */
export function Note({ isUrgent, ...props }: NoteProps) {
  const role = isUrgent ? "alert" : "note";
  return <p role={role} {...props} />;
}

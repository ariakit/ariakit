import type { ComponentProps } from "react";

/** Puts buttons next to each other. */
export function ButtonGroup(props: ComponentProps<"div">) {
  return (
    <div role="group" className="flex border border-current/20" {...props} />
  );
}

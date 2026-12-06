// Type contracts of the table of contents, which takes the props of a
// navigation. pnpm tsc checks this file; it renders nothing.
import { Toc } from "@ariakit/ui/components/toc.ariakit.react";

// A table of contents centers each marker on the first line of its link and
// draws only numbers and dots, so it leaves out the box marker and the marker
// span of a list.
<Toc
  // @ts-expect-error A link draws no box marker.
  $marker="box"
/>;
<Toc
  // @ts-expect-error A marker stays on the first line of its link.
  $markerSpan={2}
/>;

import { cv } from "clava";

/** Press scaling and transitions for interactive elements. */
export const active = cv({
  class: "ui-active",
  variants: {
    /** Whether to scale the element when active (pressed). */
    $active: [
      "ui-active--on",
      // Press and release share an origin. As a class it sorts before the
      // override in `carouselButton`.
      "origin-bottom",
    ],
    /**
     * Animates press scaling. Extenders with their own transition list must
     * replace this variant and include `--active-transition` and
     * `--active-duration`.
     */
    $transition: "ui-active--transition",
    /**
     * Horizontal press depth, overriding `$activeDepth`. Use smaller values for
     * wider elements.
     */
    $activeDepthX: (value: number) => ({
      style: { "--active-depth-x": `${value}` },
    }),
    /**
     * Vertical press depth, overriding `$activeDepth`. Use smaller values for
     * taller elements. Controls with descriptions halve the shared depth by
     * default.
     */
    $activeDepthY: (value: number) => ({
      style: { "--active-depth-y": `${value}` },
    }),
    /**
     * Press depth. Use smaller values for larger elements.
     * @default 5
     */
    $activeDepth: (value: number) => ({
      style: { "--active-depth": `${value}` },
    }),
  },
  defaultVariants: {
    $transition: true,
    $activeDepth: 5,
  },
});

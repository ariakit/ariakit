import { cv } from "clava";
import { edge, hasEdgeColor } from "./edge.ts";

/**
 * Draws a thin rectangular outline around the box of an element, like the
 * bounding box of a design tool, with a small square centered on each corner
 * when `$corners` is set. Apply it to an empty element over the box that it
 * outlines, hidden from assistive technologies, as the `BoundingBox` style
 * component does: `<span aria-hidden {...boundingBox.jsx({ $corners: true })}
 * />`. The host places the element, such as with `absolute inset-0` or a
 * shared grid area.
 *
 * The outline runs outside the box, one line wide, so boxes one line apart
 * share the line between them. Lines and squares take the edge color of the
 * surface, and the edge variants change it. Each line and square paints the
 * edge over the layer color, so a shared line paints once, not twice, and a
 * square covers the lines under it. A selected box, such as one with
 * `data-selected="true"`, takes the brand edge at full strength, as a selection
 * box does, draws its outline, and paints over the boxes around it. The element
 * is decoration: it takes no pointer events, and print and forced colors hide
 * it.
 *
 * The squares reach half a square and half a line past the box. They stick to
 * the inline edges of the screen or of a scroll container, so a square that the
 * edge would cut moves in and shows whole, and the outline stays. Where another
 * parent clips the box, such as one with `overflow: clip`, set
 * `--bounding-box-room-start` or `--bounding-box-room-end` on the element or an
 * ancestor to the room that shows past the inline start or end of the box,
 * which is negative when the box passes the clip.
 *
 * The browser finds those edges without the transforms of the ancestors. In a
 * parent that a transform moves, such as one centered with `left: 50%` and
 * `translate: -50%`, set `$sticky` to `false`, or the squares can move off the
 * corners. A parent centered without a transform, such as with `inset-x-0
 * mx-auto`, doesn't need it.
 */
export const boundingBox = cv({
  extend: [edge],
  class: [
    "ui-bounding-box",
    // Use classes so print and forced colors hide the box even with caller
    // styles.
    "print:hidden forced-colors:hidden",
  ],
  variants: {
    /**
     * Draws the outline. Defaults to `true`. Set it to `false` when the host
     * already draws lines along the edges of the box, such as the lines in the
     * gaps of a grid, so that only the squares of `$corners` paint. A selected
     * box still draws its outline, over those lines.
     */
    $outline: "ui-bounding-box--outline",
    /**
     * Draws a square on each corner of the outline, centered on the line. The
     * squares paint over the lines of the boxes around them. The element
     * becomes a grid, whose items are the strips of squares at its start and
     * its end, on its `::before` and `::after`.
     */
    $corners: "ui-bounding-box--corners",
    /**
     * Keeps the squares of `$corners` whole at the inline edges of the screen
     * or of a scroll container, where they move into the box. Defaults to
     * `true`. Set it to `false` when a transform moves an ancestor of the box,
     * because the browser finds the edges without the transform and can move
     * the squares off the corners.
     */
    $sticky: "ui-bounding-box--sticky",
  },
  defaultVariants: {
    // Resolve the edge against the surrounding surface without painting a
    // layer. The squares fill with this surface.
    $layer: "transparent",
    $outline: true,
    $sticky: true,
  },
  refine({ variants, addClass }) {
    if (!hasEdgeColor(variants.$edge)) return;
    // A box with an edge color paints over the boxes around it, so its lines
    // and squares stay whole where they share a line or a corner.
    addClass("ui-bounding-box--edge");
  },
});

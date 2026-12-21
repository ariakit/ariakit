import * as ak from "@ariakit/react";
import type { RecipeLike, VariantProps, VariantPropsWithRecipe } from "clava";
import { splitProps } from "clava";
import type * as React from "react";
import {
  createRender,
  isRenderable,
} from "../react-utils/create-render.react.ts";
import type { edge } from "../styles/edge.ts";
import type { layer } from "../styles/layer.ts";
import {
  pattern,
  patternCell,
  patternCellContent,
  patternCellBoundingBox,
  patternCells,
  patternCellSurface,
  patternHalo,
  patternRow,
} from "../styles/pattern.ts";
import { BoundingBox } from "./bounding-box.ariakit.react.tsx";

export interface PatternOwnProps {
  /**
   * Lays out the children on a grid of modules: `true`, a custom element, or
   * `PatternCells` props. It renders `PatternCells` around the children and
   * sets `$cells`. `$cells` also renders it, and takes precedence when both
   * props are set.
   */
  cells?: boolean | React.ReactElement | PatternCellsProps;
}

export type PatternProps<
  R extends RecipeLike<typeof pattern, R> = typeof pattern,
> = ak.RoleProps<"div"> &
  VariantPropsWithRecipe<typeof pattern, R> &
  PatternOwnProps & {
    /**
     * The recipe applied in place of `pattern`, such as one that extends it and
     * `frameBase` for a border, corners, and padding. It must supply every
     * `pattern` variant. Give it a `$layer` default of `"transparent"` when it
     * draws a border, which takes its color from a layer on the element. A
     * static `$layer` default of `true` adds no layer, because `pattern` reads
     * it as the default of `layer`. To paint the pattern, use a computed
     * default, as in `$layer: () => true`, or a layer color.
     */
    recipe?: R;
  };

/**
 * Renders an element that paints a repeating pattern behind its children. The
 * pattern is decoration: it is not in the accessibility tree, takes no pointer
 * events, and forced colors hide it. Say any meaning of the pattern in text.
 * With `cells`, the children sit on a grid of modules, and `PatternCell` and
 * `PatternRow` round their size, so the lines run between them.
 * @example
 * <Pattern $kind="grid" $fade="radial" render={<section />}>
 *   <Heading>
 *     <PatternHalo>Release notes</PatternHalo>
 *   </Heading>
 * </Pattern>
 * @example
 * <Pattern $kind="grid" $size="24px" cells render={<section />}>
 *   <PatternCell>
 *     <Heading>Release notes</Heading>
 *   </PatternCell>
 *   <PatternCell $space={1}>
 *     <Button>Read the changelog</Button>
 *   </PatternCell>
 * </Pattern>
 */
export function Pattern<
  R extends RecipeLike<typeof pattern, R> = typeof pattern,
>({ recipe, cells, $cells, children, ...props }: PatternProps<R>) {
  const styles = recipe ?? pattern;
  const [variantProps, rest] = splitProps(props, styles);
  const hasCells = $cells ?? isRenderable(cells);
  const cellsProps = typeof cells === "boolean" ? undefined : cells;
  // Explicit props avoid making the generic component's recipe required.
  const cellsEl = hasCells
    ? createRender<PatternCellsProps>(PatternCells, cellsProps)
    : null;
  return (
    <ak.Role.div
      {...styles.jsx({ ...variantProps, $cells: hasCells })}
      {...rest}
    >
      {cellsEl ? <ak.Role render={cellsEl}>{children}</ak.Role> : children}
    </ak.Role.div>
  );
}

export interface PatternCellsProps
  extends ak.RoleProps<"div">, VariantProps<typeof patternCells> {}

/**
 * Renders the grid of modules that the cells of a pattern sit on. The `cells`
 * prop of `Pattern` renders it, so use it directly only for a custom element,
 * such as a list with cells as its items.
 * @example
 * <Pattern $kind="grid" cells={<PatternCells render={<ul />} />}>
 *   <PatternCell render={<li />}>Fast builds</PatternCell>
 *   <PatternCell render={<li />}>Calm colors</PatternCell>
 * </Pattern>
 */
export function PatternCells(props: PatternCellsProps) {
  const [variantProps, rest] = splitProps(props, patternCells);
  return <ak.Role.div {...patternCells.jsx(variantProps)} {...rest} />;
}

// The variants of edge without the layer variants that it extends. The bounding
// box takes only its edge from the cell, because a layer would paint over the
// cell.
type PatternCellBoundingBoxEdgeKey = Exclude<
  keyof VariantProps<typeof edge>,
  keyof VariantProps<typeof layer>
>;

export interface PatternCellProps
  extends
    ak.RoleProps<"div">,
    VariantProps<typeof patternCell>,
    Pick<
      VariantProps<typeof patternCellBoundingBox>,
      PatternCellBoundingBoxEdgeKey
    > {
  /**
   * Renders a `BoundingBox` around the cell: a thin outline in the gutter
   * around it and a small square on each corner, like the bounding box of a
   * design tool. Cells one gutter apart share the line between them. The edge
   * variants, such as `$edge` and `$edgeRaw`, set its color, and a bounding box
   * with an edge color paints over the ones around it.
   */
  $corners?: boolean;
}

/**
 * Renders a box in a `Pattern` with `cells` that rounds its width and height up
 * to whole modules and covers the lines with the surface of the pattern. The
 * content keeps some room at the sides and stays centered, unless `$align` or
 * `$justify` moves it. Put related content, such as a heading and its
 * description, in cells next to each other, or in one cell. `$corners` outlines
 * the cell. The cell copies the surface of the pattern, so don't render it as a
 * positioned element.
 * @example
 * <PatternCell $space={1} $align="start">
 *   <Text render={<p />}>Ships in two days.</Text>
 * </PatternCell>
 * @example
 * <PatternCell $corners $edge="brand" $edgeRaw $justify="start">
 *   <Heading>Release notes</Heading>
 * </PatternCell>
 */
export function PatternCell({ children, ...props }: PatternCellProps) {
  const [variantProps, boxProps, rest] = splitProps(
    props,
    patternCell,
    patternCellBoundingBox,
  );
  return (
    <ak.Role.div {...patternCell.jsx(variantProps)} {...rest}>
      <span aria-hidden {...patternCellSurface.jsx()} />
      {boxProps.$corners && (
        <BoundingBox recipe={patternCellBoundingBox} {...boxProps} />
      )}
      <span {...patternCellContent.jsx()}>{children}</span>
    </ak.Role.div>
  );
}

export interface PatternRowProps
  extends ak.RoleProps<"div">, VariantProps<typeof patternRow> {}

/**
 * Renders `PatternCell` elements side by side in a `Pattern` with `cells`, one
 * gutter apart, so a line runs between them. It centers them, such as stats or
 * cards with `$columns`. On a narrow grid, it wraps them onto lines that start
 * at its start.
 * @example
 * <PatternRow $space={1}>
 *   <PatternCell>12k stars</PatternCell>
 *   <PatternCell>300 releases</PatternCell>
 * </PatternRow>
 */
export function PatternRow(props: PatternRowProps) {
  const [variantProps, rest] = splitProps(props, patternRow);
  return <ak.Role.div {...patternRow.jsx(variantProps)} {...rest} />;
}

export interface PatternHaloProps
  extends ak.RoleProps<"span">, VariantProps<typeof patternHalo> {}

/**
 * Renders text with a soft patch of the surface color behind it, so a pattern
 * around the text does not cross the letters. Use it inside a `Pattern` over a
 * flat surface. Over a gradient or a photo, the patch shows, so use
 * `$fade="hole"` instead.
 * @example
 * <Heading>
 *   <PatternHalo>Release notes</PatternHalo>
 * </Heading>
 */
export function PatternHalo(props: PatternHaloProps) {
  const [variantProps, rest] = splitProps(props, patternHalo);
  return <ak.Role.span {...patternHalo.jsx(variantProps)} {...rest} />;
}

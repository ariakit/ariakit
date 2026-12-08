import * as ak from "@ariakit/react";
import type { RecipeLike, VariantProps, VariantPropsWithRecipe } from "clava";
import { splitProps } from "clava";
import { pattern, patternHalo } from "../styles/pattern.ts";

export type PatternProps<
  R extends RecipeLike<typeof pattern, R> = typeof pattern,
> = ak.RoleProps<"div"> &
  VariantPropsWithRecipe<typeof pattern, R> & {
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
 * @example
 * <Pattern $kind="grid" $fade="radial" render={<section />}>
 *   <Heading>
 *     <PatternHalo>Release notes</PatternHalo>
 *   </Heading>
 * </Pattern>
 */
export function Pattern<
  R extends RecipeLike<typeof pattern, R> = typeof pattern,
>({ recipe, ...props }: PatternProps<R>) {
  const styles = recipe ?? pattern;
  const [variantProps, rest] = splitProps(props, styles);
  return <ak.Role.div {...styles.jsx(variantProps)} {...rest} />;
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

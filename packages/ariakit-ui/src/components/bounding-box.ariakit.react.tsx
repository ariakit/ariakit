import * as ak from "@ariakit/react";
import type { RecipeLike, VariantPropsWithRecipe } from "clava";
import { splitProps } from "clava";
import { boundingBox } from "../styles/bounding-box.ts";

export type BoundingBoxProps<
  R extends RecipeLike<typeof boundingBox, R> = typeof boundingBox,
> = ak.RoleProps<"span"> &
  VariantPropsWithRecipe<typeof boundingBox, R> & {
    /**
     * The recipe applied in place of `boundingBox`, such as one that extends it
     * to place the box in a part of another component. It must supply every
     * `boundingBox` variant.
     */
    recipe?: R;
  };

/**
 * Renders an empty element that draws a thin outline around the box that it
 * covers, like the bounding box of a design tool, with a small square on each
 * corner when `$corners` is set. Place it over the box, such as with
 * `absolute inset-0` in a positioned parent, or in the grid area of the box.
 * It's decoration: it's hidden from assistive technologies, it takes no pointer
 * events, and print and forced colors hide it. The edge variants set its color.
 * Set `data-selected="true"` to select it, which draws it in the brand color
 * above the boxes around it.
 * @example
 * <div className="relative p-4">
 *   <Text>Ships in two days.</Text>
 *   <BoundingBox $corners className="absolute inset-0" />
 * </div>
 */
export function BoundingBox<
  R extends RecipeLike<typeof boundingBox, R> = typeof boundingBox,
>({ recipe, ...props }: BoundingBoxProps<R>) {
  const styles = recipe ?? boundingBox;
  const [variantProps, rest] = splitProps(props, styles);
  return <ak.Role.span aria-hidden {...styles.jsx(variantProps)} {...rest} />;
}

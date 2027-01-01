import * as ak from "@ariakit/react";
import type { VariantProps } from "clava";
import { splitProps } from "clava";
import { buttonGroup } from "../styles/button.ts";
import { CarouselFrame } from "./carousel.ariakit.react.tsx";
import type { CarouselButtonRender } from "./carousel.ariakit.react.tsx";

export interface ButtonGroupProps
  extends ak.GroupProps, VariantProps<typeof buttonGroup> {
  /**
   * Renders scroll buttons before and after a segmented group, outside the
   * element with the `group` role. They show with a fine pointer while the
   * group can scroll toward their side. Defaults to `true`.
   */
  buttons?: boolean;
  /**
   * The button before a segmented group, as `true`, an element, or
   * `CarouselButton` props. `false` omits it. Defaults to a button named
   * "Scroll backward".
   */
  previousButton?: CarouselButtonRender;
  /**
   * The button after a segmented group, as `true`, an element, or
   * `CarouselButton` props. `false` omits it. Defaults to a button named
   * "Scroll forward".
   */
  nextButton?: CarouselButtonRender;
}

/**
 * Groups related buttons in one surface. With `$kind="segmented"`, the group
 * scrolls sideways when it doesn't fit, fades its segments at each end while
 * more segments lie that way, and shows buttons that scroll it with a fine
 * pointer. A carousel root holds the group and the buttons, which sit outside
 * the element with the `group` role. The root paints the surface of the group
 * and takes `className` and `style`.
 * @example
 * <ButtonGroup aria-label="Edit history">
 *   <Button>Undo</Button>
 *   <Button>Redo</Button>
 * </ButtonGroup>
 * @example
 * // Without a surface, an edge, or padding, the buttons keep a gap. Remove it
 * // to join buttons with borders into one shape.
 * <ButtonGroup aria-label="Period" $p="none" $gap={0}>
 *   <Button $border $borderType="border">Day</Button>
 *   <Button $border $borderType="border">Week</Button>
 * </ButtonGroup>
 */
export function ButtonGroup({
  buttons,
  previousButton,
  nextButton,
  render,
  ...props
}: ButtonGroupProps) {
  const [variantProps, rest] = splitProps(props, buttonGroup);
  const variants = buttonGroup.getVariants(variantProps);
  if (variants.$kind !== "segmented") {
    return (
      <ak.Group {...buttonGroup.jsx(variantProps)} {...rest} render={render} />
    );
  }
  return (
    <CarouselFrame
      recipe={buttonGroup}
      {...props}
      buttons={buttons}
      previousButton={previousButton}
      nextButton={nextButton}
      render={<ak.Group render={render} />}
    />
  );
}

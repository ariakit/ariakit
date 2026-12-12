import { cv, cx } from "clava";
import { includes } from "../utils/includes.ts";
import {
  COLOR_VALUES,
  getLightnessStyleClass,
  getLightnessStyleValue,
  getScaledStyleClass,
  getScaledStyleValue,
} from "../utils/styles.ts";
import type { ColorValues } from "../utils/styles.ts";
import { INVERT_LIGHTNESS } from "./layer.ts";

/**
 * Keeps a selected surface while hovered: the selected offset, or the selected
 * push alone when the offset is unset.
 */
export const selectedHoverClass =
  "ui-selected:ui-hover:ak-state-(--selected-offset,0)";

/**
 * The disabled and forced colors states of a selected fill. A disabled fill
 * fades into the parent layer, like a disabled control with a colored or an
 * inverted layer, so that it does not look enabled. Forced colors replace a
 * fill with the canvas color, which hides the state, so the system highlight
 * colors paint it. A disabled item keeps the system disabled colors there, so
 * an edge marks its state.
 */
const selectedFillClass = cx(
  // A control group reads this class to skip the forced colors edge that it
  // gives a selected control, because the highlight already marks it.
  "ui-selected-fill",
  "ui-selected:ui-disabled:ak-layer-fade-80",
  // Stays a class to come after the classes of a caller, so that the forced
  // colors rules still apply. Without it, the browser draws a canvas plate
  // behind the text, which hides the text on the highlight. It also keeps the
  // colors of the element, so the rules below set each one.
  "ui-selected:not-ui-disabled:forced-colors:forced-color-adjust-none",
  "ui-selected:not-ui-disabled:forced-colors:bg-[Highlight]",
  // A bevel gradient would cover the highlight.
  "ui-selected:not-ui-disabled:forced-colors:bg-none",
  // The hover ink would replace the text color.
  "ui-selected:not-ui-disabled:forced-colors:text-[HighlightText]!",
  // Parts that set their own color or fill, such as a description or a badge,
  // would keep them under the highlight colors. A bar keeps its system fill.
  "ui-selected:not-ui-disabled:forced-colors:**:text-[HighlightText]",
  "ui-selected:not-ui-disabled:forced-colors:**:not-[.ui-bar]:bg-transparent",
  // The focus ring of the other controls in forced colors.
  "ui-selected:not-ui-disabled:forced-colors:outline-[Highlight]",
  "ui-selected:ui-disabled:forced-colors:ak-frame-border-[length:max(1px,var(--border-width,1px))]",
);

interface SelectedSurfaceVariants {
  $selectedOffset?: string | number | boolean;
  $selectedPush?: string | number | boolean;
}

/** Whether a selected lightness variant paints a surface. */
function paintsSurface(value?: string | number | boolean) {
  if (value == null) return false;
  if (value === false) return false;
  // Expressions such as `var(--offset)` are not numbers and still paint.
  return Number(value) !== 0;
}

/**
 * Whether the selected offset or push paints a surface. Recipes that paint a
 * selected surface another way add `selectedHoverClass` when this is false.
 */
export function hasSelectedSurface(variants: SelectedSurfaceVariants) {
  if (paintsSurface(variants.$selectedOffset)) return true;
  return paintsSurface(variants.$selectedPush);
}

/**
 * Shared surface effects for pressed, checked, selected, and current items. A
 * selected surface stays the same while hovered. Without one, a selected item
 * shows the hover state like the others, such as a current tab marked only by a
 * bar.
 */
export const selected = cv({
  class: "[--selected-offset:initial]",
  variants: {
    /**
     * Sets text strength from `0` to `100` while pressed, checked, selected, or
     * current. The value inherits into slots. `false` clears a component
     * default.
     */
    $selectedInk(value?: (string & {}) | number | false) {
      return getScaledStyleClass({
        value,
        allowZero: true,
        property: "--selected-ink",
        class: "ui-selected:ak-ink-(--selected-ink)",
      });
    },
    /**
     * Sets the maximum lightness shift while pressed, checked, selected, or
     * current. Numbers use the same scale as `$hoverOffset`; `true` means one
     * step. The shift decreases as contrast requirements increase.
     */
    $selectedOffset(value?: string | number | boolean) {
      return getLightnessStyleClass({
        value,
        property: "--selected-offset",
        class: "ui-selected:ak-state-(--selected-offset)",
      });
    },
    /**
     * Sets the minimum lightness shift while pressed, checked, selected, or
     * current. Numbers use the same scale as `$hoverPush`; `true` means one
     * step. The shift increases as contrast requirements increase.
     */
    $selectedPush(value?: string | number | boolean) {
      return getLightnessStyleClass({
        value,
        property: "--selected-push",
        class: "ui-selected:ak-state-push-(--selected-push)",
      });
    },
    /**
     * Sets the layer color while pressed, checked, selected, or current: a
     * color name, a CSS color, or `true` for the color of the parent layer. The
     * layer paints, also when it is transparent at rest, and the hover state
     * still shows on it. `false` clears a component default, and so does
     * `"transparent"`, because a class can't stop a painted layer from
     * painting.
     */
    $selectedLayer(value?: ColorValues | (string & {}) | boolean) {
      if (!value) return;
      // As a CSS color, transparent would also hide the text.
      if (value === "transparent") return;
      if (value === true) {
        return [
          "ui-selected:ak-layer-color-(--ak-layer-parent)",
          selectedFillClass,
        ];
      }
      if (includes(COLOR_VALUES, value)) {
        const colorMap = {
          canvas: "ui-selected:ak-layer-canvas",
          brand: "ui-selected:ak-layer-brand",
          secondary: "ui-selected:ak-layer-secondary",
          success: "ui-selected:ak-layer-success",
          warning: "ui-selected:ak-layer-warning",
          danger: "ui-selected:ak-layer-danger",
        } satisfies Record<ColorValues, string>;
        // Like the `$layer` colors, which cap chroma near white and black.
        return [
          colorMap[value],
          "ui-selected:ak-layer-max-c-auto",
          selectedFillClass,
        ];
      }
      return {
        class: [
          "ui-selected:ak-layer-color-(--selected-layer)",
          "ui-selected:ak-layer-max-c-auto",
          selectedFillClass,
        ],
        style: { "--selected-layer": value },
      };
    },
    /**
     * Inverts the lightness of the layer while pressed, checked, selected, or
     * current, like `$invert`. A layer with the color of its parent turns dark
     * on a light surface and light on a dark one. With `$selectedLayer`, the
     * color of that variant inverts. The layer paints, also when it is
     * transparent at rest, and the hover state still shows on it.
     */
    $selectedInvert(value?: boolean) {
      if (!value) return;
      return {
        class: [
          // Like `$invert`, which also doubles the hover offset.
          "ui-selected:[--layer-lightness-multiplier:2]",
          "ui-selected:ak-layer-push-(--selected-invert-push)",
          "ui-selected:ak-layer-min-(--selected-invert-min)",
          "ui-selected:ak-layer-max-(--selected-invert-max)",
          "ui-selected:ak-layer-max-c-auto",
          selectedFillClass,
        ],
        style: {
          "--selected-invert-push": getLightnessStyleValue(
            INVERT_LIGHTNESS.push,
          ),
          "--selected-invert-min": getScaledStyleValue(INVERT_LIGHTNESS.min),
          "--selected-invert-max": getScaledStyleValue(INVERT_LIGHTNESS.max),
        },
      };
    },
  },
  refine({ variants, addClass }) {
    if (!hasSelectedSurface(variants)) return;
    addClass(selectedHoverClass);
  },
});

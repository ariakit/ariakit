import { cv } from "clava";
import type { VariantProps } from "clava";
import { keys } from "../utils/keys.ts";
import {
  getPaddingValue,
  getScaledStyleValue,
  getSpacingValue,
} from "../utils/styles.ts";
import { button, buttonSlot } from "./button.ts";
import { edge, getEdgeWeightValue, isEdgeColor } from "./edge.ts";
import type { EdgeColorValues } from "./edge.ts";
import { frame } from "./frame.ts";
import { hover } from "./hover.ts";
import { getStructuralLayer, hasLayerBackground, layer } from "./layer.ts";
import { scroller } from "./scroller.ts";
import {
  slotFrame,
  slotFrameContent,
  slotFrameSlot,
  slotFrameText,
} from "./slot-frame.ts";
import { textFrame } from "./text-frame.ts";
import { text } from "./text.ts";

// Classes and not styles, because Tailwind CSS writes no variable for a color
// of an inline theme or of a JavaScript config.
const tableEdgeColorClasses = {
  canvas: "[--table-edge-color:--theme(--color-canvas)]",
  brand: "[--table-edge-color:--theme(--color-brand)]",
  secondary: "[--table-edge-color:--theme(--color-secondary)]",
  success: "[--table-edge-color:--theme(--color-success)]",
  warning: "[--table-edge-color:--theme(--color-warning)]",
  danger: "[--table-edge-color:--theme(--color-danger)]",
} satisfies Record<EdgeColorValues, string>;

/**
 * Returns the edge settings as custom properties. Each table part resolves them
 * on its own surface so grid lines keep matching hovered and selected rows.
 */
function getTableEdge(variants: VariantProps<typeof edge>) {
  const color = variants.$edge;
  const weight = getEdgeWeightValue(variants.$edgeWeight);
  const push = variants.$edgePush;
  const style: Record<string, string> = {};
  const isNamed = isEdgeColor(color);
  if (color != null && color !== "unset" && !isNamed) {
    style["--table-edge-color"] = color;
  }
  if (weight != null) {
    style["--table-edge-alpha"] = getScaledStyleValue(weight);
  } else if (variants.$edgeRaw) {
    style["--table-edge-alpha"] = "1";
  }
  if (push != null && push !== "") {
    style["--table-edge-push"] = getScaledStyleValue(push);
  } else if (variants.$edgeRaw) {
    style["--table-edge-push"] = "0";
  }
  return { class: isNamed ? tableEdgeColorClasses[color] : undefined, style };
}

function hasEdgeModifier(variants: VariantProps<typeof edge>) {
  return keys(variants).some((key) => {
    if (!key.startsWith("$edge")) return false;
    const value = variants[key];
    if (value == null) return false;
    if (value === false) return false;
    if (value === "") return false;
    if (value === "unset") return false;
    return true;
  });
}

/**
 * Checks whether a table part resolves an edge of its own, for its border or,
 * without one, for the grid lines that edge variants color.
 */
function hasOwnEdge(
  variants: VariantProps<typeof edge> & { $border?: TableBorderValue },
) {
  if (variants.$border) return true;
  if (hasEdgeModifier(variants)) return true;
  // Unlike the other edge variants, it doesn't turn on the border.
  if (variants.$darkEdgeWeight == null) return false;
  return variants.$darkEdgeWeight !== "unset";
}

// Border widths are unitless pixel counts because border-image slices require
// numbers. Inherited channels supply both cells and the outer border.
type TableBorderValue = boolean | number;

function getBorderWidth(value: TableBorderValue) {
  if (value === false) return 0;
  if (value === true) return 1;
  return value;
}

function getBorderStyle(channels: readonly string[], value?: TableBorderValue) {
  if (value == null) return;
  const width = getBorderWidth(value);
  const style: Record<string, string> = {};
  for (const channel of channels) {
    style[`--table-border-${channel}`] = `${width}`;
  }
  return { style };
}

// Declare these variants locally to replace frame's border resolver. Put
// narrower sides last so they override broader widths regardless of caller prop
// order.
const tableBorderVariants = {
  /**
   * Sets cell grid borders, or outer borders on the container. `true` means
   * 1px; numbers are pixel widths. Values inherit into cells.
   */
  $border(value?: TableBorderValue) {
    return getBorderStyle(["s", "e", "bs", "be"], value);
  },
  /**
   * Overrides `$border` on the inline-start and inline-end sides, the borders
   * between columns.
   */
  $borderInline(value?: TableBorderValue) {
    return getBorderStyle(["s", "e"], value);
  },
  /** Overrides `$border` on the block axis, the borders between rows. */
  $borderBlock(value?: TableBorderValue) {
    return getBorderStyle(["bs", "be"], value);
  },
  /**
   * Overrides the inline-start side only. Between columns the wider of the two
   * sides is drawn.
   */
  $borderInlineStart(value?: TableBorderValue) {
    return getBorderStyle(["s"], value);
  },
  /**
   * Overrides the inline-end side only. Between columns the wider of the two
   * sides is drawn.
   */
  $borderInlineEnd(value?: TableBorderValue) {
    return getBorderStyle(["e"], value);
  },
  /**
   * Overrides the block axis on the leading side only. Between rows the wider
   * of the two block sides is drawn.
   */
  $borderBlockStart(value?: TableBorderValue) {
    return getBorderStyle(["bs"], value);
  },
  /**
   * Overrides the block axis on the trailing side only. Between rows the wider
   * of the two block sides is drawn.
   */
  $borderBlockEnd(value?: TableBorderValue) {
    return getBorderStyle(["be"], value);
  },
  /**
   * Insets column dividers from row edges. Numbers scale the spacing token.
   * Adjacent rows each add the inset, so internal gaps are twice the value.
   */
  $borderInset(value?: string | number) {
    if (value == null) return;
    return {
      style: { "--table-border-inset": getSpacingValue(value) },
    };
  },
};

// Match border precedence in the generated styles. Each side overrides its
// axis, which overrides $border.
const outerBorderSides = [
  ["$borderInlineStart", "$borderInline"],
  ["$borderInlineEnd", "$borderInline"],
  ["$borderBlockStart", "$borderBlock"],
  ["$borderBlockEnd", "$borderBlock"],
] as const;

type OuterBorderKey = "$border" | (typeof outerBorderSides)[number][number];

/**
 * Checks whether a table container draws an outer border on a side or paints a
 * surface, so its edges are visible.
 */
function hasVisibleEdges(
  variants: VariantProps<typeof layer> &
    Partial<Record<OuterBorderKey, TableBorderValue>>,
) {
  for (const [sideKey, axisKey] of outerBorderSides) {
    const value = variants[sideKey] ?? variants[axisKey] ?? variants.$border;
    if (value == null) continue;
    if (getBorderWidth(value) > 0) return true;
  }
  return hasLayerBackground(variants);
}

/**
 * A table with shared cell spacing, border widths, and adaptive edge colors. It
 * takes the text variants of `text`, which the cells inherit.
 */
export const table = cv({
  extend: [textFrame, text],
  class: "ui-table-edge-inputs ui-table",
  variants: {
    ...tableBorderVariants,
    /**
     * Sets the side padding at the start of the first column and at the end of
     * the last column, so the text at the edges of the table lines up with the
     * content around it. `"none"` puts the text on the edges, such as in prose,
     * and a length, such as `var(--shell-gutter)`, lines it up with the page.
     * Numbers scale the spacing token and round to a whole pixel. The caption
     * and the slots, frames, and sort buttons in the edge cells follow it.
     * Defaults to the side padding of the other cells. In a container with
     * `$cover`, it defaults to the padding of the frame that the container
     * covers, less the margin of the container and the outer border that it
     * draws at each edge, so the text lines up with the other content of the
     * frame. When nothing is left, such as in a frame without padding, it stays
     * the side padding of the cells. The table container, the scroller, and a
     * cell with `$truncate` clip what reaches past their edges. A slot in an
     * edge cell also moves into the gutter. So with `"none"` or a small gutter,
     * the table cuts off the outer focus ring of an edge control, such as a
     * checkbox in the first column. For a table with controls in its edge
     * columns, keep the default gutter, or use a gutter with room for the ring.
     */
    $gutter(value?: "none" | (string & {}) | number) {
      if (value == null) return;
      return {
        style: {
          "--table-gutter": getPaddingValue(value === "none" ? 0 : value),
        },
      };
    },
  },
  defaultVariants: {
    // Disable frame borders; cells draw grid lines from the border channels.
    $borderType: "unset",
    $p: 3,
  },
  refine({ variants }) {
    return getTableEdge(variants);
  },
});

/**
 * A table container that clips the corners of the table and draws its outer
 * border. It's rounded when it has a border or a surface, or when it covers a
 * frame, and square otherwise, so a table without visible edges is as square as
 * the space around it.
 */
export const tableContainer = cv({
  extend: [frame],
  class: [
    "ui-table-container",
    // The focus ring of the scroller.
    "ak-outline ak-outline-brand outline-offset-1",
    // Use separate width classes so the border style from `frameBase` sorts
    // after them.
    "border-s-[calc(var(--table-border-s,0)*1px)]",
    "border-e-[calc(var(--table-border-e,0)*1px)]",
    "border-bs-[calc(var(--table-border-bs,0)*1px)]",
    "border-be-[calc(var(--table-border-be,0)*1px)]",
  ],
  variants: {
    ...tableBorderVariants,
  },
  defaultVariants: {
    // Disable frame borders because the width channels draw the outer borders.
    $borderType: "unset",
    $rounded(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      // A covering container takes its corners from the frame that it covers.
      if (variants.$cover) return "xl";
      if (hasVisibleEdges(variants)) return "xl";
      // With no visible edges, keep the table, rows and focus rings square.
      return "none";
    },
    $forceRounded(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      if (variants.$cover) return false;
      // A nested frame keeps a concentric radius from the frame around it, so
      // only a forced radius keeps the container square.
      return variants.$rounded === "none";
    },
    $p: "none",
  },
  refine({ variants, addClass }) {
    // The head takes a tint only inside visible edges.
    if (hasVisibleEdges(variants)) {
      addClass("ui-table-container--edges");
    }
    return getTableEdge(variants);
  },
});

/** A table caption aligned with the cell content. */
export const tableCaption = cv({
  extend: [text],
  class: "ui-table-caption",
});

/**
 * The scroll area of a table. It takes every `scroller` variant, and it scrolls
 * in both directions by default. The container draws its focus ring, because it
 * clips the area.
 */
export const tableScroller = cv({
  extend: [scroller],
  class: "ui-table-scroller",
  defaultVariants: {
    // The table takes its corners from the container.
    $frame: false,
    $scrollAxis: "both",
    $focus: false,
  },
});

/** A row group with optional sticky positioning and table edge flags. */
export const tableRowGroup = cv({
  extend: [layer],
  class: "ui-table-edge-inputs ui-table-row-group",
  variants: {
    /**
     * Pins the group above pinned cells and row focus rings while scrolling.
     */
    $sticky: {
      top: "ui-table-row-group--sticky-top",
      bottom: "ui-table-row-group--sticky-bottom",
    },
  },
});

/**
 * A table header group with smaller text. In a container with a border or a
 * surface, the head has a distinct surface too.
 */
export const tableHead = cv({
  extend: [tableRowGroup],
  class: "whitespace-nowrap text-sm",
  defaultVariants: {
    // Tint only inside visible edges to avoid a floating band. Sticky heads
    // still paint the surrounding surface to cover rows. Default to no tint
    // without a container.
    $lightnessOffset: "calc(var(--table-edges, 0) * 0.5)",
  },
});

/** A table footer group with optional sticky positioning. */
export const tableFoot = cv({
  extend: [tableRowGroup],
});

/** Shared inset borders for table rows and cells. */
const tableItem = cv({
  extend: [edge],
  variants: {
    /**
     * Draws a border inside the grid lines without changing the layout. Edge
     * modifiers enable it automatically. Set to `false` to turn it off, `true`
     * for 1px, or a number for a width in pixels. Keyboard focus replaces it.
     */
    $border(value?: TableBorderValue) {
      if (!value) return;
      return {
        style: { "--table-item-border": `${value === true ? 1 : value}px` },
      };
    },
  },
  defaultVariants: {
    $border(defaultValue, variants) {
      if (defaultValue != null) {
        return defaultValue;
      }
      return hasEdgeModifier(variants);
    },
  },
});

/** A table row with hover, selection, and keyboard focus styles. */
export const tableRow = cv({
  extend: [tableItem, hover],
  class: "ui-table-edge-inputs ui-table-row",
  variants: {
    /**
     * Uses `$hoverOffset` to tint the row and its surrounding grid lines on
     * hover.
     */
    $hover: "ui-table-row--hover",
    /**
     * Sets keyboard focus ring thickness. The ring is a pseudo-element above
     * the cells so pinned cells cannot cover it.
     */
    $focus: {
      1: "ui-focus-visible:after:border",
      true: "ui-focus-visible:after:border-2",
      2: "ui-focus-visible:after:border-2",
      3: "ui-focus-visible:after:border-3",
    },
    /**
     * Tints the row and surrounding grid lines when `aria-selected="true"`.
     * Hover can still adjust the selected surface.
     */
    $selected: "ui-table-row--selected",
  },
  defaultVariants: {
    $focus: true,
    $hoverOffset(defaultValue, variants) {
      if (!variants.$hover) return defaultValue;
      return defaultValue ?? 0.5;
    },
  },
  refine({ variants, addClass }) {
    const tableEdge = variants.$border ? undefined : getTableEdge(variants);
    // Keep a custom item border color out of the grid lines and hover shadow.
    if (!variants.$border) {
      addClass("[--table-grid-edge:var(--ak-edge)]");
    }
    if (!variants.$focus && !variants.$border) {
      return tableEdge;
    }
    addClass([
      "ui-focus-visible:outline-none",
      // Place the ring inside grid lines, above pinned cells and below sticky
      // groups.
      "after:absolute after:inset-x-0",
      "after:inset-bs-[calc(var(--table-row-line-bs,0)*1px)]",
      "after:inset-be-[calc(var(--table-row-line-be,0)*1px)]",
      "after:z-2 after:pointer-events-none",
      "after:rounded-t-(--table-row-radius-bs)",
      "after:rounded-b-(--table-row-radius-be)",
    ]);
    if (variants.$border) {
      addClass(
        "relative after:border-(length:--table-item-border) after:border-(--ak-edge)",
      );
    } else {
      addClass(
        "ui-focus-visible:relative after:content-none ui-focus-visible:after:content-['']",
      );
    }
    if (variants.$focus) {
      addClass(
        "ak-outline ak-outline-brand ui-focus-visible:after:border-(--ak-outline)",
      );
    }
    return tableEdge;
  },
});

/**
 * A table cell with grid borders, keyboard focus, optional column pinning, and
 * the text variants of `Text`.
 */
export const tableCell = cv({
  extend: [tableItem, text],
  class: "ui-table-edge-inputs ui-table-cell",
  variants: {
    /**
     * Whether the cell is a header, and which kind. A header sets `$weight` to
     * `semibold` by default, and a column header also sets `$ink` to `70`.
     */
    $header: {
      false: "",
      column: "ui-table-cell--header-column",
      row: "",
    },
    /** Aligns and formats the cell for numbers. */
    $numeric: "ui-table-cell--numeric",
    /**
     * Pins a column to the scrolling edge. Set on every cell, including its
     * header. The cell paints its row surface and owns the divider facing
     * scrolling content. A one-pixel extension covers Chromium gaps at
     * fractional device-pixel edges.
     */
    $sticky: {
      start: "ui-table-cell--sticky-start",
      end: "ui-table-cell--sticky-end",
    },
    /**
     * Draws a ring inside the cell while it has keyboard focus, and how thick.
     * The ring fills the padding box, the box inside the lines.
     */
    $focus: {
      1: "ui-focus-visible:inset-ring",
      true: "ui-focus-visible:inset-ring-2",
      2: "ui-focus-visible:inset-ring-2",
      3: "ui-focus-visible:inset-ring-3",
    },
    /**
     * Sizes the column to its content. Give another column `$grow` to absorb
     * extra width. Declarative rows inherit this from the header cell.
     */
    $fit: "ui-table-cell--fit",
    /**
     * Takes the surplus width of the table, so a `$fit` column stays at its
     * content width.
     */
    $grow: "w-full",
    /**
     * Truncates the text of the cell to one line with an ellipsis. The text
     * doesn't widen the column, so the column takes its width from `$grow` on
     * its header, or from a width class. In a `TableCellContent` or a
     * `TableCellFrame`, also set `$truncate` on each `TableCellText` that can
     * be long.
     */
    $truncate: "ui-table-cell--truncate",
  },
  defaultVariants: {
    $header: false,
    $focus: true,
    $layer(defaultValue, variants) {
      if (variants.$sticky) {
        return defaultValue ?? true;
      }
      if (defaultValue !== true) return defaultValue;
      // Cells with their own edge colors need a local layer to resolve borders
      // and grid lines.
      if (hasOwnEdge(variants)) return "transparent";
      // Keep the row surface visible until a cell modifier paints its own
      // layer. Until then, the cell takes the grid edge of its row.
      return getStructuralLayer(variants);
    },
    $ink(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      if (variants.$header !== "column") return;
      return 70;
    },
    $weight(defaultValue, variants) {
      if (defaultValue != null && defaultValue !== "auto") return defaultValue;
      if (!variants.$header) return defaultValue;
      return "semibold";
    },
  },
  refine({ variants, addClass }) {
    if (variants.$header && !variants.$numeric) {
      addClass("text-start");
    }
    addClass("ui-focus-visible:outline-none");
    if (variants.$border || variants.$layer === false) {
      addClass("[--table-cell-edge:var(--table-grid-edge,var(--ak-edge))]");
    } else {
      addClass("[--table-cell-edge:var(--ak-edge)]");
    }
    if (variants.$border) {
      addClass(
        "inset-ring-(length:--table-item-border) inset-ring-(--ak-edge)",
      );
    }
    if (variants.$focus) {
      addClass(
        "ak-outline ak-outline-brand ui-focus-visible:inset-ring-(--ak-outline)",
      );
    }
  },
});

/**
 * A slot frame that covers its table cell, for slots beside the text of the
 * cell, such as an icon or an avatar. Its text starts where the text of the
 * column starts, and its slots sit as far from the side line as from the top
 * line.
 */
export const tableCellFrame = cv({
  extend: [slotFrame],
  defaultVariants: {
    $cover: true,
  },
});

/**
 * A slot in a table cell or in a `TableCellFrame`, such as an icon, a badge, or
 * a button. It moves into the side padding of the cell, so it sits as far from
 * the side line as from the top line. A `box` slot is one line tall by default,
 * so it fits a badge or an icon button but shrinks a button with text.
 */
export const tableCellSlot = cv({
  extend: [slotFrameSlot],
});

/**
 * Stacks lines of text in a table cell or in a `TableCellFrame`, such as a name
 * and an email. In a frame, it fills the free space in the row, so the slots
 * after it sit at the end.
 */
export const tableCellContent = cv({
  extend: [slotFrameContent],
});

/**
 * Text in a table cell, in a `TableCellFrame`, or in a `TableCellContent`, with
 * the text variants of `Text`.
 */
export const tableCellText = cv({
  extend: [slotFrameText],
  class: "ui-table-cell-text",
});

/**
 * A sorting button that fills its header cell and aligns with the column text.
 * The header cell supplies `aria-sort`.
 */
export const tableSortButton = cv({
  extend: [button],
  class: [
    "ui-table-sort-button",
    // These classes override text color from `ink` and alpha from `hover`.
    "text-inherit",
    "ui-hover:ak-ink-100",
  ],
  variants: {
    /**
     * Sets focus ring spacing. `inset` keeps the ring within the cell;
     * inherited offsets remain available.
     */
    $focusOffset: {
      inset: "-outline-offset-2",
    },
    /**
     * Puts the indicator before the label, so the label stays on the digits of
     * a numeric column.
     */
    $numeric: "flex-row-reverse",
  },
  defaultVariants: {
    // Use cell padding without another optical inset, keeping the label aligned
    // with its column.
    $p: "var(--table-py)",
    $px: "var(--table-px)",
    $rounded: "none",
    $focusOffset: "inset",
  },
});

/**
 * A sort indicator with faint chevrons when unsorted and a direction arrow set
 * by the header cell's `aria-sort`.
 */
export const tableSortIndicator = cv({
  extend: [buttonSlot],
  class: [
    "ui-table-sort-indicator",
    // Use a class so reduced motion overrides caller transitions on the
    // indicator.
    "motion-reduce:transition-none",
    // This class overrides the alpha from `ink` for unsorted columns.
    "in-aria-[sort=none]:ak-ink-(--table-sort-ink)",
  ],
  defaultVariants: {
    $size: "lg",
  },
});

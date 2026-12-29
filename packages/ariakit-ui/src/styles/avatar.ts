import { cv } from "clava";
import type { VariantProps } from "clava";
import { getSpacingValue } from "../utils/styles.ts";
import {
  controlSlot,
  disabledContentEdgeClass,
  fadesDisabledSurface,
  getDisabledContentClass,
} from "./control.ts";
import { hasEdgeColor } from "./edge.ts";
import { focus } from "./focus.ts";
import { frame } from "./frame.ts";
import type { layer } from "./layer.ts";
import { hasLayerBackground, isLayerColor } from "./layer.ts";

/**
 * Checks whether the layer of an avatar takes the tint. A neutral, canvas, or
 * transparent layer has no color to tint, and `$contrast` and `$invert` ask for
 * a surface apart from the one around it, not closer.
 */
function takesTint(variants: VariantProps<typeof layer>) {
  if (!isLayerColor(variants.$layer)) return false;
  if (variants.$layer === "canvas") return false;
  if (variants.$contrast) return false;
  return !variants.$invert;
}

/**
 * Returns the color of the ring of an avatar: its own layer color, or the brand
 * color when the avatar has none.
 */
function getRingColor({ $layer }: VariantProps<typeof layer>) {
  if (!isLayerColor($layer)) return "brand";
  if ($layer === "canvas") return "brand";
  return $layer;
}

/**
 * Sets the size that an avatar reads, on the avatar itself or on a group around
 * it. Numbers scale the spacing token; strings apply directly.
 */
function getAvatarSizeStyle(value?: number | (string & {})) {
  if (value == null) return;
  return { style: { "--avatar-size": getSpacingValue(value) } };
}

/**
 * A round box for a photo, initials, or an icon. It is two lines of text tall
 * by default. In a slot, it fills the slot height, so the slot `$size` sets its
 * size. Use a `box` slot, which takes the width of the avatar. In the marker of
 * a list item, it fills the marker, less the room around an arc of progress, so
 * the list sets its size. Use a list with a `box` marker. The initials scale
 * with the avatar. It does not clip its content, so a child can hang over its
 * edge.
 *
 * A layer color other than `canvas`, such as `$layer="brand"`, tints the
 * avatar: `$mix` defaults to `30`, and `$chroma` makes the color up to `vivid`
 * first, so a strong color mixes into the surface around it. A gray stays
 * quiet. Set `$mix={false}` for the full color, without the tint. `$contrast`
 * and `$invert` skip the tint. In a disabled control, a mix goes back to the
 * full color before the fade, so the tint stays visible.
 *
 * An avatar that paints a surface has a border with an adaptive edge, which
 * shows only with a higher contrast setting and in forced colors. An explicit
 * `$border` on a fill takes the adaptive edge too, so set `$edgeWeight` for an
 * edge that shows at rest. The border of an avatar with a fill is a ring, so it
 * takes no room.
 */
export const avatar = cv({
  extend: [frame, focus],
  class: "ui-avatar font-medium",
  variants: {
    /**
     * Sets the avatar size. Numbers scale the spacing token, so the avatar
     * follows the font size; strings apply directly as CSS lengths, such as
     * `"1lh"` for one line of text. In a slot or a list marker, the slot or the
     * marker sets the size.
     * @default "2lh"
     */
    $size: getAvatarSizeStyle,
    /**
     * Draws a line around the avatar, with a gap between them, such as for a
     * person who speaks or has a new story. The line and the gap grow with the
     * avatar. They are outside of it, so the photo and the layout keep their
     * size: leave about an eighth of the avatar free on each side. The line
     * takes the color of the avatar, or the brand color when it has none.
     * `$edge` and the other edge variants change it. The gap is clear, but in a
     * group it takes the color of the surface around the group, to cover the
     * avatar behind it. The focus ring moves outside of the line, in place of
     * the offset that `$focusOffset` sets.
     */
    $ring: "ui-avatar--ring",
  },
  defaultVariants: {
    $layer(defaultValue) {
      // Replace only frame's transparent default; preserve explicit colors.
      if (defaultValue !== "transparent") return defaultValue;
      return true;
    },
    $lightnessOffset(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      // An offset would give an outlined avatar a fill.
      if (!variants.$layer) return false;
      if (variants.$layer === "transparent") return false;
      // Keep the avatar visible on a matching surface.
      return true;
    },
    $mix(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      // A tint keeps avatars in many colors quiet next to the text.
      if (!takesTint(variants)) return defaultValue;
      return 30;
    },
    $chroma(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      // The mix takes away chroma, so start from a stronger color. A full color
      // stays as it is, such as the color of a logo.
      if (!variants.$mix) return defaultValue;
      if (!takesTint(variants)) return defaultValue;
      if (variants.$hue != null) return "vivid";
      // As strong as `vivid` for most colors, but a gray stays quiet, and black
      // doesn't turn pink. An absolute chroma would show their faint hue.
      return "min(22, c * 300)";
    },
    // A fill can vanish in forced colors or match its surroundings at high
    // contrast. Keep a border for these modes.
    $border(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      // The ring uses the edge color, so the default border would show in that
      // color too. The refine callback adds a border only for forced colors.
      if (variants.$ring) return defaultValue;
      if (!hasLayerBackground(variants)) return defaultValue;
      return true;
    },
    $edge(defaultValue, variants) {
      if (!variants.$ring) return defaultValue;
      if (hasEdgeColor(defaultValue)) return defaultValue;
      return getRingColor(variants);
    },
    $edgeHue(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      if (!variants.$ring) return defaultValue;
      // Copy the layer hue unless the caller chose a different edge color. The
      // computed $edge may not be resolved yet.
      if (hasEdgeColor(variants.$edge)) {
        if (variants.$edge !== getRingColor(variants)) return defaultValue;
      }
      return variants.$hue;
    },
    $edgeRaw(defaultValue, variants) {
      if (!variants.$ring) return defaultValue;
      return defaultValue ?? true;
    },
    $edgeWeight(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      if (!variants.$border) return defaultValue;
      if (variants.$edgeRaw) return defaultValue;
      // Without a fill the frame's edge is the only boundary.
      if (!hasLayerBackground(variants)) return defaultValue;
      // Otherwise the default edge appears only in forced colors or high
      // contrast.
      return "adaptive";
    },
    $borderType(defaultValue, variants) {
      // A ring replaces the default border on dark surfaces without shifting
      // the image or initials. Unfilled avatars keep the frame's border type.
      if (defaultValue !== "auto") return defaultValue;
      if (!hasLayerBackground(variants)) return defaultValue;
      return "ring";
    },
    $rounded: "full",
    // Stay round inside padded frames, which would otherwise reduce the radius
    // to follow their corners.
    $forceRounded: true,
    $p: "none",
  },
  refine({ variants, addClass }) {
    addClass(getDisabledContentClass(variants));
    if (variants.$ring) {
      // Forced colors turn the default border into one that takes room. Keep
      // that room, so the photo has the same size with and without the ring.
      if (variants.$border == null && hasLayerBackground(variants)) {
        addClass("forced-colors:ak-frame-border");
      }
      if (
        variants.$edgeLightnessMin == null &&
        variants.$edgeLightnessMax == null
      ) {
        // Keep the line visible on light and dark pages, also with a light hue
        // such as yellow.
        addClass("ak-light:ak-edge-max-l-60 ak-dark:ak-edge-min-l-70");
      }
      // The line has a color also when the avatar has none.
      if (!fadesDisabledSurface(variants)) {
        addClass(disabledContentEdgeClass);
      }
    }
    // Restore full color before fading the surface so tints stay visible.
    if (!variants.$mix) return;
    if (!fadesDisabledSurface(variants)) return;
    addClass("ui-avatar--fade-mix");
  },
});

/**
 * An image that covers the avatar. The avatar does not clip, so the image takes
 * the corners of the avatar. Set `data-loaded` on the image once its photo
 * loads, so that the fallback of the avatar hides. The `AvatarImage` component
 * sets it.
 */
export const avatarImage = cv({
  class: "ui-avatar-image",
});

/**
 * The initials or an icon of an avatar that has a photo. It fills the avatar,
 * and an icon in it takes half of the avatar. A rule on the avatar hides it
 * once the image has `data-loaded`. The fallback and the image must be direct
 * children of the avatar, in any order.
 */
export const avatarFallback = cv({
  class: "ui-avatar-fallback",
});

/**
 * A slot on the edge of an avatar for a status icon, a count, a letter, or a
 * small logo. It takes its size from the avatar and sits on the curve of a
 * round one. Its border has the color of the surface around the avatar, so the
 * slot reads as a cut-out. Put it after the image, as a direct child of the
 * avatar. Set `$layer` for its color. Without children, it is a dot.
 */
export const avatarSlot = cv({
  extend: [controlSlot],
  class: "ui-avatar-slot font-semibold",
  variants: {
    /**
     * Sets the slot size. `auto` is a part of the avatar size, a little more
     * than a third. `md`, `lg`, and `xl` follow the text size of the avatar. Do
     * not use the other named sizes here: they need the text or the padding of
     * a control.
     * @default "auto"
     */
    $size: { auto: "ui-avatar-slot--size-auto" },
  },
  defaultVariants: {
    $floating: "bottom-end",
    $size: "auto",
    // The round avatar would make every other radius round too.
    $forceRounded: true,
  },
});

/**
 * A row of avatars where each one covers the end of the one before it. It sets
 * one size for its avatars. An avatar inside another element, such as a tooltip
 * anchor, still gets the line around it, and the element takes the overlap.
 */
export const avatarGroup = cv({
  class: "ui-avatar-group",
  variants: {
    /**
     * Sets the size of the avatars in the group. Numbers scale the spacing
     * token; strings apply directly as CSS lengths. An avatar with its own
     * `$size` keeps it.
     * @default "2lh"
     */
    $size: getAvatarSizeStyle,
  },
});

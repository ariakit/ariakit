import { cv } from "clava";
import type { VariantProps } from "clava";
import { getSpacingValue } from "../utils/styles.ts";
import { fadesDisabledSurface, getDisabledContentClass } from "./control.ts";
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
 * avatar: `$mix` defaults to `15`, so the color mixes into the surface around
 * it. Set `$mix={false}` for the full color. `$contrast` and `$invert` skip the
 * tint. In a disabled control, a mix goes back to the full color before the
 * fade, so every color avatar fades to the same surface as a full color one.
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
  },
  defaultVariants: {
    $layer(defaultValue) {
      // Replace only frame's transparent default; preserve explicit colors.
      if (defaultValue !== "transparent") return defaultValue;
      return true;
    },
    $lightnessOffset(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      // An offset would paint an avatar without a surface, such as an outlined
      // one.
      if (!variants.$layer) return false;
      if (variants.$layer === "transparent") return false;
      // Shift the surface away from the parent, so the avatar shows on a
      // surface of the same color.
      return true;
    },
    $mix(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      // A tint keeps avatars in many colors quiet next to the text.
      if (!takesTint(variants)) return defaultValue;
      return 15;
    },
    // Forced colors remove the fill, and a higher contrast setting can move the
    // fill to the color of the surface around it, such as a tint or a neutral
    // fill on a white card. The fill may be the only boundary.
    $border(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      if (!hasLayerBackground(variants)) return defaultValue;
      return true;
    },
    $edgeWeight(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      if (!variants.$border) return defaultValue;
      if (variants.$edgeRaw) return defaultValue;
      // Without a fill, such as on an outlined avatar, the border is the
      // boundary, so it keeps the edge of the frame.
      if (!hasLayerBackground(variants)) return defaultValue;
      // The edge shows only in those modes, unless the caller sets a weight.
      return "adaptive";
    },
    $borderType(defaultValue, variants) {
      // Replace only frame's auto default, which draws a border on a dark
      // surface. A ring takes no room, so the border doesn't move the initials
      // or the image. Without a fill, the border keeps the type of the frame.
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
    // An avatar in a disabled control fades like the slots of the control.
    addClass(getDisabledContentClass(variants));
    // The fade would leave almost nothing of a mix, such as the tint, so the
    // mix goes back to the full color first. Only a surface that fades needs
    // it.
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
 * A row of avatars where each one covers the end of the one before it. It sets
 * one size for its avatars. An avatar inside another element, such as a tooltip
 * anchor, still gets the ring, and the element takes the overlap.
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

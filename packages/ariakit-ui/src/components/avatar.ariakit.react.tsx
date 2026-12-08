import * as ak from "@ariakit/react";
import { useMergeRefs, useSafeLayoutEffect } from "@ariakit/react-utils";
import type { VariantProps } from "clava";
import { splitProps } from "clava";
import type { SyntheticEvent } from "react";
import { useState } from "react";
import {
  avatar,
  avatarFallback,
  avatarGroup,
  avatarImage,
} from "../styles/avatar.ts";

interface LabelProps {
  "aria-label"?: string;
  "aria-labelledby"?: string;
}

/** Whether the element has a name for assistive technology. */
function hasLabel(props: LabelProps) {
  if (props["aria-label"] != null) return true;
  return props["aria-labelledby"] != null;
}

export interface AvatarProps
  extends ak.RoleProps<"span">, VariantProps<typeof avatar> {}

/**
 * Returns the props that make an avatar one image with a name, or hide it. An
 * avatar that renders another element, or has its own `role` or `aria-hidden`,
 * keeps what the caller gave it.
 */
function getAvatarImageRoleProps(props: AvatarProps) {
  if (props.render != null) return;
  if (props.role != null) return;
  if (props["aria-hidden"] != null) return;
  if (hasLabel(props)) return { role: "img" } as const;
  return { "aria-hidden": true } as const;
}

/**
 * A round box for a photo, initials, or an icon. It is decorative by default,
 * because the name of the person usually follows it. Pass `aria-label` when the
 * avatar stands alone, and it becomes one image with that name. With `render`
 * or `role`, such as for a link, the avatar keeps the role and the name you
 * give it. In a control, put it in a `box` slot, which sets its size. In a
 * list, pass it as the `icon` of a `ListItem` in a list with `$marker="box"`,
 * which sets its size.
 * @example
 * <Avatar>HK</Avatar>
 * @example
 * <Avatar aria-label="Hana Kobayashi" $layer="brand" $size={10}>
 *   <AvatarImage src="/hana.jpg" />
 *   <AvatarFallback>HK</AvatarFallback>
 * </Avatar>
 * @example
 * <Button>
 *   <ButtonSlot $kind="box">
 *     <Avatar>MR</Avatar>
 *   </ButtonSlot>
 *   <ButtonLabel>Maya Rivera</ButtonLabel>
 * </Button>
 * @example
 * <List $marker="box" $markerSpan={2}>
 *   <ListItem icon={<Avatar>MR</Avatar>}>
 *     <p>Maya Rivera joined the team</p>
 *     <p>Yesterday</p>
 *   </ListItem>
 * </List>
 */
export function Avatar(props: AvatarProps) {
  const [variantProps, rest] = splitProps(props, avatar);
  return (
    <ak.Role.span
      {...getAvatarImageRoleProps(rest)}
      {...avatar.jsx(variantProps)}
      {...rest}
    />
  );
}

export interface AvatarImageProps
  extends ak.RoleProps<"img">, VariantProps<typeof avatarImage> {}

interface AvatarImageResult {
  /** The `src` prop of the image when it loaded or failed. */
  src?: AvatarImageProps["src"];
  /** The `srcSet` prop of the image when it loaded or failed. */
  srcSet?: AvatarImageProps["srcSet"];
  /** Whether the photo loaded or failed. */
  status: "loaded" | "failed";
  /** The image element that loaded the photo. */
  image?: HTMLImageElement;
}

/**
 * A photo that covers the avatar. Put the initials or an icon in an
 * `AvatarFallback` next to it: they show while the photo loads and stay when it
 * fails, because the image then removes itself, and they hide once the photo
 * loads. The image sets `data-loaded` when its photo loads, also when the photo
 * loaded before the page hydrated. When `src` or `srcSet` changes on the same
 * image element, it keeps the flag until the new photo loads or fails, because
 * the browser shows the previous photo until then. Initials as plain text next
 * to the image are not supported, because nothing hides them. The image is
 * decorative, so the name goes on the `Avatar`. It renders again when `src` or
 * `srcSet` changes. Pass `render` to use the image component of a framework,
 * and keep `src` or `srcSet` on `AvatarImage` too, so that it knows when the
 * photo changes. `onLoad` and `onError` run only for events after the page
 * hydrates. An image in the server HTML that loads or fails before that still
 * gets its result, but no event reaches them.
 * @example
 * <Avatar aria-label="Hana Kobayashi">
 *   <AvatarImage src="/hana.jpg" />
 *   <AvatarFallback>HK</AvatarFallback>
 * </Avatar>
 */
export function AvatarImage({ ref, ...props }: AvatarImageProps) {
  const [variantProps, { onError, onLoad, ...rest }] = splitProps(
    props,
    avatarImage,
  );
  // The image element is state, so the check below also runs when a render
  // element with a new key replaces it.
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const mergedRef = useMergeRefs(ref, setImage);
  const [result, setResult] = useState<AvatarImageResult | null>(null);
  const { src, srcSet } = rest;
  const isCurrentResult =
    result != null && result.src === src && result.srcSet === srcSet;
  const failed = isCurrentResult && result.status === "failed";
  // The browser keeps painting a loaded photo until the next source loads or
  // fails, so the flag stays through a source change on the same element.
  const loaded = result?.status === "loaded";

  // Forget a failure once the source changes, so a source that failed before
  // gets a new try when it comes back, such as after a network error.
  if (result?.status === "failed" && !isCurrentResult) {
    setResult(null);
  }

  // An image in the server HTML can load or fail before React attaches onLoad
  // and onError, and React does not replay those events. Read the result once
  // the image mounts, before the browser paints, so the fallback does not show
  // for a frame under a photo that has already loaded.
  useSafeLayoutEffect(() => {
    if (!image) return;
    if (!image.complete) {
      // A new image element, such as a render element with a key, paints
      // nothing until its photo loads, so it does not keep the flag.
      setResult((result) => (result?.image === image ? result : null));
      return;
    }
    const imageStatus = image.naturalWidth > 0 ? "loaded" : "failed";
    setResult({ src, srcSet, status: imageStatus, image });
  }, [image, src, srcSet]);

  if (failed) return null;

  const handleLoad = (event: SyntheticEvent<HTMLImageElement, Event>) => {
    onLoad?.(event);
    setResult({ src, srcSet, status: "loaded", image: event.currentTarget });
  };

  const handleError = (event: SyntheticEvent<HTMLImageElement, Event>) => {
    onError?.(event);
    setResult({ src, srcSet, status: "failed" });
  };

  return (
    <ak.Role.img
      ref={mergedRef}
      alt=""
      {...avatarImage.jsx(variantProps)}
      {...rest}
      data-loaded={loaded || undefined}
      onLoad={handleLoad}
      onError={handleError}
    />
  );
}

export interface AvatarFallbackProps
  extends ak.RoleProps<"span">, VariantProps<typeof avatarFallback> {}

/**
 * The initials or an icon of an avatar that has a photo. It shows while the
 * `AvatarImage` loads and after it fails, and it hides once the photo loads. It
 * can come before or after the image. An avatar without a photo takes the
 * initials as plain children instead.
 * @example
 * <Avatar aria-label="Hana Kobayashi">
 *   <AvatarImage src="/hana.jpg" />
 *   <AvatarFallback>HK</AvatarFallback>
 * </Avatar>
 */
export function AvatarFallback(props: AvatarFallbackProps) {
  const [variantProps, rest] = splitProps(props, avatarFallback);
  return <ak.Role.span {...avatarFallback.jsx(variantProps)} {...rest} />;
}

export interface AvatarGroupProps
  extends ak.RoleProps<"div">, VariantProps<typeof avatarGroup> {}

/**
 * A row of avatars where each one covers the end of the one before it. `$size`
 * sets the size of all its avatars. For a count of the people that it does not
 * show, add one more `Avatar`. With `aria-label` or `aria-labelledby`, it gets
 * the `group` role.
 * @example
 * <AvatarGroup aria-label="Project members">
 *   <Avatar aria-label="Hana Kobayashi">HK</Avatar>
 *   <Avatar aria-label="Tom Becker">TB</Avatar>
 *   <Avatar aria-label="3 more members">+3</Avatar>
 * </AvatarGroup>
 */
export function AvatarGroup(props: AvatarGroupProps) {
  const [variantProps, rest] = splitProps(props, avatarGroup);
  return (
    <ak.Role.div
      role={hasLabel(rest) ? "group" : undefined}
      {...avatarGroup.jsx(variantProps)}
      {...rest}
    />
  );
}

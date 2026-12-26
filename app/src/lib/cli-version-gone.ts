/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { GoneNames } from "ariakit/protocol";

export interface GoneEntry extends Omit<GoneNames, "since"> {
  /**
   * The first version without the names. Leave it out for a new entry: the
   * build takes it from the last version, or it is the version of the build.
   */
  since?: string;
}

/**
 * The names that a version of the CLI had and that no file of ours exports any
 * more. `ariakit update` shows the hint to people who still import them. A name
 * that moved to another file needs no entry. Keep the old entries, because a
 * project can skip versions.
 */
export const goneNames: GoneEntry[] = [
  {
    file: "components/carousel.tsx",
    names: ["CarouselViewport"],
    hint: "Use CarouselScroller. Its $fade variant is now $scrollFade, also on TabList.",
  },
  {
    file: "components/carousel.tsx",
    names: ["CarouselViewportProps"],
    hint: "Use CarouselScrollerProps.",
  },
  {
    file: "components/carousel.tsx",
    names: ["carouselViewport"],
    hint: "Use carouselScroller. Its $fade variant is now $scrollFade.",
  },
  {
    file: "components/carousel.tsx",
    names: ["carouselViewportBase"],
    hint: "Use carouselScrollerBase. Its $fade variant is now $scrollFade.",
  },
  {
    file: "components/code-block.tsx",
    names: ["codeBlockScroll"],
    hint: "Use codeBlockScroller.",
  },
  {
    file: "components/dialog.tsx",
    names: ["DialogScroll"],
    hint: "Use DialogScroller.",
  },
  {
    file: "components/dialog.tsx",
    names: ["DialogScrollProps"],
    hint: "Use DialogScrollerProps.",
  },
  {
    file: "components/dialog.tsx",
    names: ["dialogScroll"],
    hint: "Use dialogScroller.",
  },
  {
    file: "components/popover.tsx",
    names: ["PopoverScroll"],
    hint: "Use PopoverScroller.",
  },
  {
    file: "components/popover.tsx",
    names: ["PopoverScrollProps"],
    hint: "Use PopoverScrollerProps.",
  },
  {
    file: "components/popover.tsx",
    names: ["popoverScroll"],
    hint: "Use popoverScroller.",
  },
];

/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { PopoverStore } from "@ariakit/react";
import { useStoreState } from "@ariakit/react";
import { useEffect } from "react";

/**
 * Keeps a popup in its place in a picture, and away from the page around it.
 */
const popupProps = {
  portal: false,
  flip: false,
  slide: false,
  fitViewport: false,
  autoFocusOnShow: false,
  hideOnEscape: false,
  hideOnInteractOutside: false,
  hideWhenAnchorHidden: false,
  // With the page as a part of it, it isn't above the menu of the site, which
  // then closes on Escape.
  getPersistentElements: () => [document.body],
};

/**
 * The props of a popup that is always open in a picture. The server can't place
 * it, so it opens when its anchor is there.
 */
export function useAnatomyPopup(store: PopoverStore) {
  const anchor = useStoreState(store, "anchorElement");
  const disclosure = useStoreState(store, "disclosureElement");
  // Otherwise, the popup is for the element that has the focus when it opens,
  // and goes above the menu of the site around it.
  useEffect(() => {
    if (!anchor) return;
    store.setDisclosureElement(anchor);
  }, [store, anchor]);
  return { ...popupProps, open: !!disclosure };
}

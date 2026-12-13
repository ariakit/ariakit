/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */

import { getAppThemeRootValues } from "#app/lib/app-theme.ts";
import { APP_PANEL_TOGGLE_EVENT } from "#app/lib/app.ts";
import type {
  PreviewCommandMessage,
  PreviewCompactMessage,
  PreviewResizeMessage,
  PreviewThemeMessage,
} from "#app/lib/preview-embed.ts";
import { PREVIEW_MESSAGE_TYPE } from "#app/lib/preview-embed.ts";

/** A message that a page sends to the preview page in one of its frames. */
export type PreviewHostMessage =
  | PreviewCommandMessage
  | PreviewCompactMessage
  | PreviewResizeMessage
  | PreviewThemeMessage;

/**
 * A frame follows the card width again a little before it scrolls into view, so
 * its one catch-up layout happens offscreen.
 */
export const PREVIEW_FRAME_MARGIN = "200px";

/** Sends a message to the preview page in a frame. */
export function postToFrame(
  iframe: HTMLIFrameElement,
  message: PreviewHostMessage,
) {
  // Next.js previews load from another origin.
  iframe.contentWindow?.postMessage(message, "*");
}

/** Sends the theme of the app to the preview page in a frame. */
export function postFrameTheme(iframe: HTMLIFrameElement) {
  postToFrame(iframe, {
    type: PREVIEW_MESSAGE_TYPE,
    action: "theme",
    theme: getAppThemeRootValues(),
  });
}

interface PreviewFrameState {
  iframe: HTMLIFrameElement;
  /** Follows the card width. */
  stage: Element;
  /** The box that the frame fills. */
  viewport: HTMLElement;
  stageWidth: number | null;
  /**
   * The width of the frame parent, which follows the stage, or the width that
   * the resize handle gives it.
   */
  viewportWidth: number | null;
  /**
   * The width that the frame took last. The style of the frame can round a
   * fractional width, so it can't tell whether the frame has its width.
   */
  frameWidth: number | null;
  near: boolean;
  settleId: number;
  settling: boolean;
  /** Whether the frame keeps its height while its card changes size. */
  held: boolean;
}

/**
 * Gives each preview frame on the page the width of its viewport, but keeps
 * that width while the frame is away from the screen and while its card changes
 * width, such as during a sidebar animation or a window resize. The frame keeps
 * its height too, since a card can change height with its width, and it keeps
 * its size from the moment that a site panel opens or closes. Each frame lays
 * out a full page, and a browser lays out a frame again on each step of a
 * resize, even offscreen. A frame takes its new size once the card keeps its
 * width for a whole frame, or when it comes near the screen after a resize that
 * it missed. The page in the frame takes that size without its transitions. The
 * resize handle changes only the viewport, so the frame follows it right away.
 *
 * Cards hydrate as they come near the viewport, so this runs once for the page
 * and covers the frames of cards that have not hydrated yet. Returns a function
 * that stops it, so the observers don't run for the frames of a page that is
 * gone.
 */
export function setupPreviewFrames() {
  const states = new Map<Element, PreviewFrameState>();
  const frameStates: PreviewFrameState[] = [];

  // A card with an aspect ratio, such as a gallery tile, changes height with
  // its width. The box of the frame keeps following the card and clips the
  // frame. The box takes the height that the frame gives it, so the card keeps
  // the minimum height that the frame sets.
  const hold = (state: PreviewFrameState, height: number) => {
    if (state.held) return;
    state.held = true;
    const { iframe, viewport } = state;
    iframe.style.minHeight = `${height}px`;
    iframe.style.maxHeight = `${height}px`;
    viewport.style.contain = "size";
    // The card sets the height of the frame from the page, or the class of the
    // frame sets a fallback height.
    viewport.style.containIntrinsicHeight =
      iframe.style.height || "var(--preview-frame-height)";
    viewport.style.overflow = "clip";
  };

  // Reads the heights before the frames change, so the page doesn't lay out
  // again between them. Returns the frames that this call holds.
  const holdAll = (toHold: Iterable<PreviewFrameState>) => {
    const heights = new Map<PreviewFrameState, number>();
    for (const state of toHold) {
      if (state.held) continue;
      heights.set(state, state.iframe.getBoundingClientRect().height);
    }
    for (const [state, height] of heights) {
      hold(state, height);
    }
    return heights.keys();
  };

  const release = (state: PreviewFrameState) => {
    if (!state.held) return;
    state.held = false;
    const { iframe, viewport } = state;
    iframe.style.removeProperty("min-height");
    iframe.style.removeProperty("max-height");
    viewport.style.removeProperty("contain");
    viewport.style.removeProperty("contain-intrinsic-height");
    viewport.style.removeProperty("overflow");
  };

  const canFollow = (state: PreviewFrameState) => {
    if (!state.near) return false;
    if (state.settling) return false;
    return state.viewportWidth != null;
  };

  const follow = (state: PreviewFrameState) => {
    if (!canFollow(state)) return;
    state.frameWidth = state.viewportWidth;
    state.iframe.style.width = `${state.viewportWidth}px`;
    release(state);
  };

  // A frame that missed a resize away from the screen keeps its old width or
  // its held height.
  const missedResize = (state: PreviewFrameState) => {
    if (state.held) return true;
    return state.frameWidth !== state.viewportWidth;
  };

  // Frames take their new width after a resize one per animation frame, so
  // their layouts do not add up to one long frame. A frame that can't follow,
  // such as one away from the screen, takes no animation frame, so the frames
  // on the screen take their new size soon after their pages got the resize
  // message.
  const queue = new Set<PreviewFrameState>();
  let flushing = false;
  const flush = () => {
    for (const state of queue) {
      queue.delete(state);
      if (!canFollow(state)) continue;
      follow(state);
      requestAnimationFrame(flush);
      return;
    }
    flushing = false;
  };
  const enqueue = (state: PreviewFrameState) => {
    queue.add(state);
    if (flushing) return;
    flushing = true;
    requestAnimationFrame(flush);
  };

  // Each step of a resize restarts the wait. The second callback runs after a
  // whole frame, unless another step comes first. The page in the frame gets
  // the resize message at least a frame before the queue resizes the frame.
  const settle = (state: PreviewFrameState) => {
    const settleId = ++state.settleId;
    state.settling = true;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (settleId !== state.settleId) return;
        state.settling = false;
        if (canFollow(state) && state.frameWidth !== state.viewportWidth) {
          postToFrame(state.iframe, {
            type: PREVIEW_MESSAGE_TYPE,
            action: "resize",
          });
        }
        enqueue(state);
      });
    });
  };

  const intersectionObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const state = states.get(entry.target);
        if (!state) continue;
        state.near = entry.isIntersecting;
        if (!canFollow(state)) continue;
        if (!missedResize(state)) continue;
        // The frame takes its new size like a frame on the screen, so its page
        // gets the resize message first.
        settle(state);
      }
    },
    { rootMargin: PREVIEW_FRAME_MARGIN },
  );

  // The observer reports the stage and the viewport of a card together, so a
  // viewport change without a stage change comes from the resize handle.
  const resizeObserver = new ResizeObserver((entries) => {
    const resized = new Set<PreviewFrameState>();
    const pageResized = new Set<PreviewFrameState>();
    for (const entry of entries) {
      const state = states.get(entry.target);
      if (!state) continue;
      const width = entry.contentRect.width;
      if (entry.target === state.stage) {
        const previousWidth = state.stageWidth;
        state.stageWidth = width;
        // The first report is the initial size, not a resize.
        if (previousWidth != null && previousWidth !== width) {
          pageResized.add(state);
        }
      } else {
        state.viewportWidth = width;
        resized.add(state);
      }
    }
    holdAll(pageResized);
    for (const state of pageResized) {
      settle(state);
    }
    for (const state of resized) {
      follow(state);
    }
  });

  // A transition that can resize cards: one on an element whose parent holds a
  // card, as a sidebar resizes the main column next to it, but not one in the
  // card, such as the fade of its frame.
  const resizesCards = (animation: Animation) => {
    if (!(animation instanceof CSSTransition)) return false;
    if (!(animation.effect instanceof KeyframeEffect)) return false;
    const { target } = animation.effect;
    const parent = target?.parentElement;
    if (!target || !parent) return false;
    return frameStates.some(
      (state) => parent.contains(state.stage) && !state.stage.contains(target),
    );
  };

  // The observer reports a card after the layout that resized it, which can
  // already change the height of the frame, such as when a gallery row gets
  // shorter. So the frames keep the height that they have before a site panel
  // opens or closes. A fold can start a frame or more after the toggle, so the
  // frames take their new size as after a resize only once its transitions end.
  const onPanelToggle = () => {
    holdAll(frameStates);
    const held = frameStates.filter((state) => state.held);
    if (!held.length) return;
    for (const state of held) {
      // A frame that still waits to take its size after an earlier fold waits
      // for this one instead, so the queue doesn't release it in this fold.
      state.settleId++;
      state.settling = true;
    }
    requestAnimationFrame(() => {
      const folds = document.getAnimations().filter(resizesCards);
      void Promise.allSettled(folds.map((fold) => fold.finished)).then(() => {
        for (const state of held) {
          if (!state.held) continue;
          settle(state);
        }
      });
    });
  };
  document.addEventListener(APP_PANEL_TOGGLE_EVENT, onPanelToggle);

  const iframes = document.querySelectorAll("iframe[data-preview-frame]");
  for (const iframe of iframes) {
    if (!(iframe instanceof HTMLIFrameElement)) continue;
    const stage = iframe.closest("[data-preview-stage]");
    const viewport = iframe.parentElement;
    if (!stage || !viewport) continue;
    const state: PreviewFrameState = {
      iframe,
      stage,
      viewport,
      stageWidth: null,
      viewportWidth: null,
      frameWidth: null,
      near: true,
      settleId: 0,
      settling: false,
      held: false,
    };
    states.set(iframe, state);
    states.set(stage, state);
    states.set(viewport, state);
    frameStates.push(state);
    intersectionObserver.observe(iframe);
    resizeObserver.observe(stage);
    resizeObserver.observe(viewport);
  }
  return () => {
    intersectionObserver.disconnect();
    resizeObserver.disconnect();
    document.removeEventListener(APP_PANEL_TOGGLE_EVENT, onPanelToggle);
  };
}

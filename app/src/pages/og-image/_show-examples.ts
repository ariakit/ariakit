/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */

// Fits the titles and the live examples of an Open Graph image, and then sets
// `data-ready` on it. An example that never loads, or a popup that never opens,
// leaves the image without the attribute, so the generator fails.

import { getWindow, invariant } from "@ariakit/utils";

type Page = ReturnType<typeof getWindow>;

/** The space between an example and the lines around its tile. */
const TILE_PADDING = 14;
const POLL_TIME = 100;
/**
 * How many polls in a row find the same size before an example counts as
 * complete. A popup that opens on hover waits half a second.
 */
const STILL_POLLS = 8;

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitUntil(condition: () => boolean) {
  while (!condition()) {
    await wait(POLL_TIME);
  }
}

function getBox(element: Element, style: CSSStyleDeclaration): Box {
  if (style.display !== "contents") return element.getBoundingClientRect();
  // The element has no box, but its text has one.
  const range = element.ownerDocument.createRange();
  range.selectNodeContents(element);
  return range.getBoundingClientRect();
}

function getVisiblePart(box: Box, clip: Box): Box | null {
  const left = Math.max(box.left, clip.left);
  const top = Math.max(box.top, clip.top);
  const right = Math.min(box.right, clip.right);
  const bottom = Math.min(box.bottom, clip.bottom);
  if (right <= left) return null;
  if (bottom <= top) return null;
  // An element that only screen readers get is one pixel wide and high.
  if (right - left < 2 && bottom - top < 2) return null;
  return { left, top, right, bottom };
}

function hasPaint(style: CSSStyleDeclaration) {
  if (style.visibility === "hidden") return false;
  if (style.backgroundColor !== "rgba(0, 0, 0, 0)") return true;
  if (style.backgroundImage !== "none") return true;
  if (style.boxShadow !== "none") return true;
  return style.borderTopStyle !== "none" && style.borderTopWidth !== "0px";
}

function isPainted(page: Page, element: Element, style: CSSStyleDeclaration) {
  if (style.visibility === "hidden") return false;
  if (element.matches("svg, img, input, textarea")) return true;
  if (hasPaint(style)) return true;
  // A pattern is in a pseudo-element that covers its element.
  for (const pseudoElement of ["::before", "::after"]) {
    const pseudoStyle = page.getComputedStyle(element, pseudoElement);
    if (pseudoStyle.content === "none") continue;
    if (pseudoStyle.opacity === "0") continue;
    if (hasPaint(pseudoStyle)) return true;
  }
  return [...element.childNodes].some(
    (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
  );
}

/**
 * Returns the box around everything that the page of an example paints, with
 * its open popups, or `null` while it paints nothing.
 */
function getPaintedBox(page: Page): Box | null {
  const { innerWidth, innerHeight, document } = page;
  const viewport = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
  let painted: Box | null = null;

  const visit = (element: Element, clip: Box) => {
    const style = page.getComputedStyle(element);
    if (style.display === "none") return;
    if (style.opacity === "0") return;
    const visible = getVisiblePart(getBox(element, style), clip);
    const fillsPage =
      visible?.left === 0 &&
      visible.top === 0 &&
      visible.right === innerWidth &&
      visible.bottom === innerHeight;
    // The backdrop of a dialog says nothing about the size of the example.
    if (visible && !fillsPage && isPainted(page, element, style)) {
      painted = {
        left: Math.min(painted?.left ?? Infinity, visible.left),
        top: Math.min(painted?.top ?? Infinity, visible.top),
        right: Math.max(painted?.right ?? 0, visible.right),
        bottom: Math.max(painted?.bottom ?? 0, visible.bottom),
      };
    }
    if (element.matches("svg")) return;
    const clips = style.overflow !== "visible" && style.display !== "contents";
    if (clips && !visible) return;
    for (const child of element.children) {
      visit(child, clips && visible ? visible : clip);
    }
  };

  for (const element of document.body.children) {
    visit(element, viewport);
  }
  return painted;
}

function getPage(iframe: HTMLIFrameElement) {
  invariant(iframe.contentDocument, "The frame of an example has no page");
  return getWindow(iframe.contentDocument);
}

// The script of the previews sets the first attribute, and their island sets
// the other one when the example can take a click.
function isLoaded({ document }: Page) {
  if (document.readyState !== "complete") return false;
  const { dataset } = document.documentElement;
  if (dataset.previewEmbedded == null) return false;
  return dataset.previewHydrated != null;
}

/** Whether the example has its data and its images, also the lazy ones. */
function hasContent({ document }: Page) {
  if (document.querySelector("[aria-busy=true]")) return false;
  return [...document.images].every((image) => {
    image.loading = "eager";
    return image.complete;
  });
}

function addStyles({ document }: Page) {
  const style = document.createElement("style");
  // Chrome paints the blur of a backdrop in the wrong place in a scaled frame.
  style.textContent = `
    html { scrollbar-width: none; }
    * { backdrop-filter: none !important; }
  `;
  document.head.appendChild(style);
}

/** Waits until the example keeps its size, and returns its box. */
async function getFinalBox(iframe: HTMLIFrameElement) {
  let box: Box | null = null;
  let stillPolls = 0;
  while (!box || stillPolls < STILL_POLLS) {
    await wait(POLL_TIME);
    const page = getPage(iframe);
    // The script of the previews waits for frames before it scrolls to a popup,
    // and a busy browser paints few of them.
    await new Promise((resolve) => page.requestAnimationFrame(resolve));
    const nextBox = getPaintedBox(page);
    const isStill = JSON.stringify(nextBox) === JSON.stringify(box);
    stillPolls = isStill && hasContent(page) ? stillPolls + 1 : 0;
    box = nextBox;
  }
  return box;
}

function openPopup({ document, MouseEvent }: Page, kind: string) {
  const trigger = document.querySelector(
    "[aria-haspopup]:not([aria-haspopup=false]), button, a",
  );
  invariant(trigger, "The example has no element that opens its popup");
  const dispatch = (type: string, position = 0) => {
    const init = { bubbles: true, cancelable: true, detail: 1 };
    const point = { screenX: position, screenY: position };
    trigger.dispatchEvent(new MouseEvent(type, { ...init, ...point }));
  };
  if (kind === "hover") {
    dispatch("mouseover");
    // Ariakit opens a popup on hover only after the mouse moves.
    dispatch("mousemove", 1);
    dispatch("mousemove", 2);
    return;
  }
  dispatch("mousedown");
  dispatch("mouseup");
  dispatch("click");
}

/** Scales the example, and puts it in the center of its tile. */
function place(iframe: HTMLIFrameElement, tile: HTMLElement, box: Box) {
  const width = box.right - box.left;
  const height = box.bottom - box.top;
  const scale = Math.min(
    (tile.clientWidth - TILE_PADDING * 2) / width,
    (tile.clientHeight - TILE_PADDING * 2) / height,
    Number(tile.dataset.maxScale ?? 1),
  );
  const x = tile.clientWidth / 2 - (box.left + width / 2) * scale;
  const y = tile.clientHeight / 2 - (box.top + height / 2) * scale;
  iframe.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  return scale;
}

async function showExample(iframe: HTMLIFrameElement) {
  const tile = iframe.parentElement;
  invariant(tile, "An example needs a tile");
  const { clientWidth, clientHeight } = tile;
  await waitUntil(() => isLoaded(getPage(iframe)));
  addStyles(getPage(iframe));
  let box = await getFinalBox(iframe);
  if (iframe.dataset.fullscreen != null) {
    iframe.style.transform = `scale(${clientWidth / iframe.clientWidth})`;
    return;
  }

  const { popup } = iframe.dataset;
  if (popup) {
    const closedBox = JSON.stringify(box);
    openPopup(getPage(iframe), popup);
    await waitUntil(() => {
      return JSON.stringify(getPaintedBox(getPage(iframe))) !== closedBox;
    });
    box = await getFinalBox(iframe);
  }

  // The backdrop of a dialog fills the page, so the page has to fill the tile.
  const scale = place(iframe, tile, box);
  const isWide = iframe.clientWidth * scale >= clientWidth;
  const isTall = iframe.clientHeight * scale >= clientHeight;
  if (isWide && isTall) return;
  iframe.style.minWidth = `${Math.ceil(clientWidth / scale)}px`;
  iframe.style.minHeight = `${Math.ceil(clientHeight / scale)}px`;
  place(iframe, tile, await getFinalBox(iframe));
}

/** Makes a title smaller until it fits the width in its `data-fit`. */
function fitTitle(title: HTMLElement) {
  const ratio = Number(title.dataset.fit) / title.offsetWidth;
  if (ratio >= 1) return;
  const fontSize = parseFloat(getComputedStyle(title).fontSize);
  title.style.fontSize = `${Math.floor(fontSize * ratio)}px`;
}

async function showImage(image: HTMLElement) {
  await document.fonts.ready;
  for (const title of image.querySelectorAll<HTMLElement>("[data-fit]")) {
    fitTitle(title);
  }
  await Promise.all([...image.querySelectorAll("iframe")].map(showExample));
  image.dataset.ready = "";
}

const image = document.querySelector<HTMLElement>("[data-og-image]");
if (image) {
  await showImage(image);
}

/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */

import { APP_NAVIGATION_ID } from "#app/lib/app.ts";
import { PRICING_PATH } from "#app/lib/paths.ts";

// How long the browser can use a page again without a request, in milliseconds.
// It's the `max-age` of pages in `public/_headers`.
const FRESH_TIME = 60 * 1000;

// How long the pointer or the focus stays on a link before its page loads.
const HOVER_DELAY = 80;

// How long a link stays on a touch screen before its page loads, so a scroll
// past many links loads none of them.
const VISIBLE_DELAY = 300;

// When each page loaded last, by its address.
const loadTimes = new Map<string, number>();

function getLink(target: EventTarget | null) {
  if (!(target instanceof Element)) return null;
  const link = target.closest("a");
  return link instanceof HTMLAnchorElement ? link : null;
}

// Returns the address of the page of a link, without the place on that page.
function getPageHref(link: HTMLAnchorElement) {
  // The server makes these pages for each person. See paths.ts.
  if (link.dataset.astroPrefetch === "false") return null;
  if (link.hasAttribute("download")) return null;
  if (link.origin !== window.location.origin) return null;
  const { pathname, search } = window.location;
  if (link.pathname === pathname && link.search === search) return null;
  return link.origin + link.pathname + link.search;
}

// Only some browsers tell this.
function isSavingData() {
  if (!("connection" in navigator)) return false;
  const { connection } = navigator;
  if (typeof connection !== "object") return false;
  if (!connection) return false;
  if ("saveData" in connection && connection.saveData) return true;
  if (!("effectiveType" in connection)) return false;
  return String(connection.effectiveType).includes("2g");
}

async function preloadPage(href: string) {
  if (!navigator.onLine) return;
  const now = performance.now();
  const loadTime = loadTimes.get(href);
  if (loadTime != null && now - loadTime < FRESH_TIME) return;
  loadTimes.set(href, now);
  try {
    const response = await fetch(href, { priority: "low" });
    // The browser caches the whole page only when something reads it.
    await response.arrayBuffer();
  } catch {
    // The click loads the page again and handles the error.
    loadTimes.delete(href);
  }
}

// A touch screen has no hover to tell which page comes next, so the pages of
// the links on the screen load.
function setupVisibleLinks() {
  const timers = new WeakMap<Element, number>();

  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      window.clearTimeout(timers.get(target));
      if (!isIntersecting) continue;
      const timer = window.setTimeout(() => {
        // The router can show the next page before the delay ends.
        if (!target.isConnected) return;
        const link = getLink(target);
        const href = link && getPageHref(link);
        if (!href) return;
        // A tablet always shows these, and there are too many of them.
        if (link.closest(`#${APP_NAVIGATION_ID}`)) return;
        // The client router doesn't load these, and few people open them.
        if (link.pathname.includes("/previews/")) return;
        // The server makes this page for each request, and the footer of every
        // page links to it.
        if (link.pathname === PRICING_PATH) return;
        if (isSavingData()) return;
        void preloadPage(href);
      }, VISIBLE_DELAY);
      timers.set(target, timer);
    }
  });

  const observeLinks = (root: Document | Element) => {
    for (const link of root.querySelectorAll("a")) {
      observer.observe(link);
    }
  };

  // React adds links too, such as the ones of the menu.
  const mutationObserver = new MutationObserver((mutations) => {
    for (const { addedNodes } of mutations) {
      for (const node of addedNodes) {
        if (!(node instanceof Element)) continue;
        if (node.localName === "a") {
          observer.observe(node);
        }
        observeLinks(node);
      }
    }
  });

  observeLinks(document);
  mutationObserver.observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
  document.addEventListener("astro:after-swap", () => {
    // The links of the page before are gone.
    observer.disconnect();
    observeLinks(document);
  });
}

/**
 * Loads the page of a link before the click, so that the client router finds it
 * in the browser cache. This replaces the prefetch of Astro, which loads each
 * page once, although the copy is fresh only for a minute, and which stops
 * following the focus after the first navigation.
 */
export function setupPagePreload() {
  let timer = 0;
  let pendingLink: HTMLAnchorElement | null = null;

  const onLink = ({ target }: Event) => {
    window.clearTimeout(timer);
    const link = getLink(target);
    pendingLink = link;
    const href = link && getPageHref(link);
    if (!href) return;
    if (isSavingData()) return;
    timer = window.setTimeout(() => void preloadPage(href), HOVER_DELAY);
  };

  const onLeave = ({ target }: Event) => {
    // The pointer can leave something else while a link has the focus.
    if (getLink(target) !== pendingLink) return;
    window.clearTimeout(timer);
  };

  const onPointerDown = ({ target }: Event) => {
    const link = getLink(target);
    const href = link && getPageHref(link);
    if (!href) return;
    void preloadPage(href);
  };

  const options = { passive: true };
  document.addEventListener("pointerover", onLink, options);
  document.addEventListener("pointerout", onLeave, options);
  document.addEventListener("focusin", onLink, options);
  document.addEventListener("focusout", onLeave, options);
  document.addEventListener("pointerdown", onPointerDown, options);
  if (window.matchMedia("(hover: none)").matches) {
    setupVisibleLinks();
  }
}

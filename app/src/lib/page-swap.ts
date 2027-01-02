/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { swapFunctions } from "astro:transitions/client";
import { APP_NAVIGATION_ID, APP_TOP_ID } from "#app/lib/app.ts";

function getLayout(root: Document) {
  const shell = root.getElementById(APP_TOP_ID);
  const sidebar = root.getElementById(APP_NAVIGATION_ID)?.parentElement;
  const island = sidebar?.querySelector("astro-island");
  if (!shell || !island) return null;
  if (sidebar?.parentElement !== shell) return null;
  // The router parses the next page in this window, so its elements have the
  // same class.
  const children = [...shell.children].filter((child) => {
    return child instanceof HTMLElement;
  });
  const parts = children.slice(children.indexOf(sidebar) + 1);
  return { shell, sidebar, island, parts };
}

function replaceAttributes(element: Element, next: Element) {
  for (const { name } of [...element.attributes]) {
    if (next.hasAttribute(name)) continue;
    element.removeAttribute(name);
  }
  for (const { name, value } of next.attributes) {
    // A write restyles the element, also with the same value.
    if (element.getAttribute(name) === value) continue;
    element.setAttribute(name, value);
  }
}

/**
 * Shows the next page as the swap of the client router does, but keeps the site
 * navigation in the document. That swap puts a new body in place and moves the
 * navigation into it, so the browser styles and lays out every link again.
 *
 * Returns whether it showed the page. It doesn't when one of the pages has no
 * site navigation, and the caller then uses the swap of the router.
 */
export function swapPageParts(nextDocument: Document) {
  const layout = getLayout(document);
  const next = getLayout(nextDocument);
  if (!layout || !next) return false;
  // A link works before React takes over the navigation. React would then find
  // the HTML of this page with the data of the next one, and it doesn't correct
  // attributes that differ, such as the one of the current link.
  if (layout.island.hasAttribute("ssr")) return false;
  const { body } = document;
  swapFunctions.deselectScripts(nextDocument);
  swapFunctions.swapRootAttributes(nextDocument);
  swapFunctions.swapHeadElements(nextDocument);
  const restoreFocus = swapFunctions.saveFocus();
  replaceAttributes(body, nextDocument.body);
  replaceAttributes(layout.shell, next.shell);
  // The rest of the body is popups of this page, the message of the router for
  // screen readers, and the styles and scripts that Astro puts there.
  for (const element of [...body.children]) {
    if (element === layout.shell) continue;
    element.remove();
  }
  for (const element of [...nextDocument.body.children]) {
    if (element === next.shell) continue;
    body.insertBefore(element, layout.shell);
  }
  // Each part has an element name of its own, and a page can have no table of
  // contents. The swap of a part moves the islands that stay, as in a body.
  const oldParts = new Map(layout.parts.map((part) => [part.localName, part]));
  let previous = layout.sidebar;
  for (const part of next.parts) {
    const oldPart = oldParts.get(part.localName);
    if (oldPart) {
      oldParts.delete(part.localName);
      swapFunctions.swapBodyElement(part, oldPart);
    } else {
      layout.shell.insertBefore(part, previous.nextElementSibling);
    }
    previous = part;
  }
  for (const oldPart of oldParts.values()) {
    oldPart.remove();
  }
  // The island renders again with these, as after the swap of the router.
  layout.island.setAttribute("ssr", "");
  layout.island.setAttribute(
    "props",
    next.island.getAttribute("props") ?? "{}",
  );
  restoreFocus();
  return true;
}

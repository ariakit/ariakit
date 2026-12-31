import type * as React from "react";

// Elements that keep their own click behavior inside a clickable row.
const INTERACTIVE = [
  "a[href]",
  "button",
  "input",
  "select",
  "textarea",
  "label",
  "summary",
  "[contenteditable]",
  "[role=button]",
  "[role=link]",
  "[role=checkbox]",
  "[role=switch]",
  "[role=menuitem]",
  "[role=combobox]",
].join(",");

function isElement(target: EventTarget | null): target is Element {
  if (!target) return false;
  return "nodeType" in target && target.nodeType === 1;
}

/**
 * Whether a click on a row lands on its passive content, so the row can forward
 * it to its own control. The control stays the way to use the row with a
 * keyboard or a screen reader; the row click is a larger pointer target. Clicks
 * on other controls, clicks that end a text selection, clicks with Cmd, Ctrl,
 * or Alt, and clicks that a key sends, such as Enter on a grid cell, keep their
 * own meaning. Click the control from the row, but don't focus it: when a
 * script focuses a button after a click on text, Chrome shows its focus ring,
 * as for the keyboard.
 */
export function isPassiveRowClick(event: React.MouseEvent<HTMLElement>) {
  if (event.defaultPrevented) return false;
  // A click that a key sends has no click count, unlike a pointer click.
  if (event.detail === 0) return false;
  if (event.button !== 0) return false;
  if (event.metaKey) return false;
  if (event.ctrlKey) return false;
  if (event.altKey) return false;
  if (!isElement(event.target)) return false;
  // React events from portals, such as a menu opened from the row, bubble
  // through the row even though their elements are elsewhere in the DOM.
  if (!event.currentTarget.contains(event.target)) return false;
  if (event.target.closest(INTERACTIVE)) return false;
  const selection = event.target.ownerDocument.getSelection();
  if (selection && !selection.isCollapsed) return false;
  return true;
}

/**
 * Stops a press on the passive content of a clickable row from selecting text
 * when the press is part of a double or triple click, which selects a word or a
 * line, or when Shift is down, which selects up to the last click. Each click
 * still reaches the row, and a drag still selects text. Focus still moves to
 * the focusable element under the pointer, such as a grid cell. Call it on
 * `mousedown`.
 */
export function preventRowClickSelection(event: React.MouseEvent<HTMLElement>) {
  if (event.detail < 2 && !event.shiftKey) return;
  if (!isPassiveRowClick(event)) return;
  event.preventDefault();
  // Restore the focus that preventing the default press would suppress,
  // including on Shift-click. Match native presses by avoiding a scroll.
  if (!isElement(event.target)) return;
  const focusable = event.target.closest<HTMLElement>("[tabindex]");
  if (!focusable) return;
  if (!event.currentTarget.contains(focusable)) return;
  focusable.focus({ preventScroll: true });
}

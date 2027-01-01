/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */

/** What a screen reader gets from an element. */
export interface Heard {
  /** Empty for an element that needs a name and has none. */
  name: string;
  role: string;
  states: string[];
}

// Screen readers don't read the values of the `role` attribute.
const roleNames: Record<string, string> = {
  tablist: "tab list",
  tabpanel: "tab panel",
};

/** Reads the text of an element without the parts that are hidden. */
function getText(element: Element) {
  // The copy of an element is an element too.
  const copy = element.cloneNode(true) as Element;
  for (const hidden of copy.querySelectorAll("[aria-hidden=true]")) {
    hidden.remove();
  }
  return copy.textContent?.trim() ?? "";
}

function getName(element: Element, role: string) {
  const labelId = element.getAttribute("aria-labelledby");
  const label = labelId && element.ownerDocument.getElementById(labelId);
  if (label) return getText(label);
  const ariaLabel = element.getAttribute("aria-label");
  if (ariaLabel) return ariaLabel;
  // The content of these roles is not their name.
  if (role === "tablist" || role === "tabpanel") return "";
  return getText(element);
}

function getPosition(tab: Element) {
  const list = tab.closest("[role=tablist]");
  if (!list) return;
  const tabs = Array.from(list.querySelectorAll("[role=tab]"));
  return `${tabs.indexOf(tab) + 1} of ${tabs.length}`;
}

/**
 * Reads the name, the role, and the states of a tab, a tab list, a tab panel,
 * or a button from its live attributes. The tests compare them with what the
 * browser gives to a screen reader, except for the position, so add a test for
 * each new role or state.
 */
export function readHeard(element: Element): Heard {
  const role = element.getAttribute("role") ?? element.localName;
  const states: string[] = [];
  const addState = (attribute: string, on: string, off?: string) => {
    const value = element.getAttribute(attribute);
    if (value === "true") {
      states.push(on);
    } else if (value === "false" && off) {
      states.push(off);
    }
  };
  addState("aria-pressed", "pressed", "not pressed");
  addState("aria-expanded", "expanded", "collapsed");
  addState("aria-selected", "selected");
  addState("aria-disabled", "unavailable");
  const position = role === "tab" && getPosition(element);
  if (position) {
    states.push(position);
  }
  const description = element.getAttribute("aria-description");
  if (description) {
    states.push(description);
  }
  const isToggle = role === "button" && element.hasAttribute("aria-pressed");
  return {
    name: getName(element, role),
    role: isToggle ? "toggle button" : (roleNames[role] ?? role),
    states,
  };
}

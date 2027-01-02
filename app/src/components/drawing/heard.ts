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
  /**
   * Empty for an element that needs a name and has none, and `undefined` for
   * one that is fine without a name, such as a separator.
   */
  name?: string;
  role: string;
  /** The value or the text of the element comes first, then its states. */
  states: string[];
}

// Screen readers don't read the values of the `role` attribute.
const roleNames: Record<string, string> = {
  alertdialog: "alert dialog",
  columnheader: "column header",
  combobox: "combo box",
  // An element without a role is only its text.
  generic: "text",
  gridcell: "cell",
  img: "image",
  listbox: "list box",
  listitem: "list item",
  menubar: "menu bar",
  menuitem: "menu item",
  menuitemcheckbox: "menu item checkbox",
  menuitemradio: "menu item radio button",
  paragraph: "text",
  radio: "radio button",
  radiogroup: "radio group",
  rowheader: "row header",
  searchbox: "search field",
  spinbutton: "number field",
  tablist: "tab list",
  tabpanel: "tab panel",
  textbox: "text field",
};

/** Returns the words of a drawing for a role. */
export function getRoleName(role: string) {
  return roleNames[role] ?? role;
}

const elementRoles: Record<string, string> = {
  article: "article",
  aside: "complementary",
  blockquote: "blockquote",
  button: "button",
  dialog: "dialog",
  fieldset: "group",
  figure: "figure",
  form: "form",
  h1: "heading",
  h2: "heading",
  h3: "heading",
  h4: "heading",
  h5: "heading",
  h6: "heading",
  hr: "separator",
  img: "img",
  li: "listitem",
  main: "main",
  nav: "navigation",
  ol: "list",
  output: "status",
  p: "paragraph",
  table: "table",
  textarea: "textbox",
  tr: "row",
  ul: "list",
};

const inputRoles: Record<string, string> = {
  button: "button",
  checkbox: "checkbox",
  number: "spinbutton",
  radio: "radio",
  range: "slider",
  reset: "button",
  search: "searchbox",
  submit: "button",
};

// The content of these roles is their name.
const contentNameRoles = new Set([
  "button",
  "cell",
  "checkbox",
  "columnheader",
  "generic",
  "gridcell",
  "heading",
  "link",
  "menuitem",
  "menuitemcheckbox",
  "menuitemradio",
  "option",
  "paragraph",
  "radio",
  "rowheader",
  "switch",
  "tab",
  "tooltip",
]);

// Screen readers read the content of these roles after the role.
const textRoles = new Set(["alert", "listitem", "note", "status", "timer"]);

// These roles are fine without a name.
const namelessRoles = new Set([
  ...textRoles,
  "article",
  "blockquote",
  "cell",
  "columnheader",
  "complementary",
  "figure",
  // An element without a role can be empty.
  "generic",
  "gridcell",
  "list",
  "main",
  "paragraph",
  "row",
  "rowheader",
  "separator",
]);

// Only these roles can be checked, and they are not checked without the state.
const checkRoles = new Set([
  "checkbox",
  "menuitemcheckbox",
  "menuitemradio",
  "radio",
  "switch",
]);

// Only these roles can be selected.
const selectRoles = new Set(["gridcell", "option", "row", "tab"]);

// The elements whose name is the text of one of their children.
const nameElements: Record<string, string> = {
  fieldset: "legend",
  svg: "title",
  table: "caption",
};

const fieldRoles = new Set(["combobox", "searchbox", "spinbutton", "textbox"]);

const popupNames: Record<string, string> = {
  dialog: "opens a dialog",
  grid: "opens a grid",
  listbox: "opens a list",
  menu: "opens a menu",
  tree: "opens a tree",
  true: "opens a menu",
};

const currentNames: Record<string, string> = {
  date: "current date",
  location: "current location",
  page: "current page",
  step: "current step",
  time: "current time",
  true: "current",
};

const sortNames: Record<string, string> = {
  ascending: "sorted ascending",
  descending: "sorted descending",
};

// The items that a screen reader counts, and the list that they belong to.
const positions = [
  { item: "[role=tab]", list: "[role=tablist]" },
  { item: "[role=option]", list: "[role=listbox]" },
  { item: "[role^=menuitem]", list: "[role=menu], [role=menubar]" },
  { item: "[role=radio], [type=radio]", list: "[role=radiogroup]" },
];

function isButton(element: Element): element is HTMLButtonElement {
  return element.localName === "button";
}

function isInput(element: Element): element is HTMLInputElement {
  return element.localName === "input";
}

function isTextArea(element: Element): element is HTMLTextAreaElement {
  return element.localName === "textarea";
}

// A select has another type of `remove`, so it isn't an `Element` by itself.
function isSelect(element: Element): element is Element & HTMLSelectElement {
  return element.localName === "select";
}

function isHidden(element: Element) {
  if (element.getAttribute("aria-hidden") === "true") return true;
  const { display, visibility } = getComputedStyle(element);
  return display === "none" || visibility === "hidden";
}

/** Checks the item and the elements between it and its list. */
function isHiddenIn(item: Element, list: Element) {
  let element: Element | null = item;
  while (element && element !== list) {
    if (isHidden(element)) return true;
    element = element.parentElement;
  }
  return false;
}

/** Without a scope, a header is for its row when the row also has data. */
function getHeaderRole(element: Element) {
  const scope = element.getAttribute("scope");
  if (scope === "row" || scope === "rowgroup") return "rowheader";
  if (scope || element.closest("thead")) return "columnheader";
  return element.parentElement?.querySelector(":scope > td:not(:empty)")
    ? "rowheader"
    : "columnheader";
}

function getRole(element: Element): string {
  const role = element.getAttribute("role");
  if (role === "region" || (!role && element.localName === "section")) {
    // It's a region only when something names it.
    const isNamed =
      element.getAttribute("aria-label")?.trim() ||
      getReferences(element, "aria-labelledby").length > 0;
    return isNamed ? "region" : "generic";
  }
  if (role) return role;
  if (isInput(element)) {
    if (element.hasAttribute("list")) return "combobox";
    return inputRoles[element.type] ?? "textbox";
  }
  if (isSelect(element)) {
    return element.multiple ? "listbox" : "combobox";
  }
  switch (element.localName) {
    case "a":
      return element.hasAttribute("href") ? "link" : "generic";
    case "td":
      return element.closest("[role=grid]") ? "gridcell" : "cell";
    case "th":
      return getHeaderRole(element);
  }
  return elementRoles[element.localName] ?? "generic";
}

function clean(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

interface ReadTextParams {
  /** Leaves out this control, because a label can be around it. */
  labeled?: Element;
  /** Reads only what is in the element, and not its own label. */
  content?: boolean;
}

/**
 * Reads the text of an element as a part of a name, without the parts that are
 * hidden. When the element itself is hidden, all of it counts, because an
 * `aria-labelledby` can point to a hidden label.
 */
function getText(
  element: Element,
  { labeled, content }: ReadTextParams = {},
): string {
  const all = !!element.closest("[aria-hidden=true]") || isHidden(element);
  const read = (node: Node): string => {
    if (node.nodeType === node.TEXT_NODE) return node.textContent ?? "";
    if (node.nodeType !== node.ELEMENT_NODE) return "";
    // The type of the node says that it's an element.
    const child = node as Element;
    if (child === labeled) return "";
    if (child.localName === "br") return " ";
    if (child !== element && !all && isHidden(child)) return "";
    const label =
      child === element && content
        ? ""
        : child.getAttribute("aria-label")?.trim() ||
          child.getAttribute("alt") ||
          getValue(child, getRole(child));
    const text = label || Array.from(child.childNodes, read).join("");
    // Without a space, the words of two boxes would be one word.
    return /^(inline|contents)$/.test(getComputedStyle(child).display)
      ? text
      : ` ${text} `;
  };
  return clean(read(element));
}

/** Finds the elements that an attribute has the IDs of. */
function getReferences(element: Element, attribute: string) {
  const ids = element.getAttribute(attribute)?.split(/\s+/) ?? [];
  return ids.flatMap((id) => element.ownerDocument.getElementById(id) ?? []);
}

function getReferencedText(element: Element, attribute: string) {
  const references = getReferences(element, attribute);
  return clean(references.map((reference) => getText(reference)).join(" "));
}

/** Reads a name that doesn't come from the content of the element. */
function getLabel(element: Element) {
  const label =
    getReferencedText(element, "aria-labelledby") ||
    element.getAttribute("aria-label")?.trim();
  if (label) return label;
  if (
    isButton(element) ||
    isInput(element) ||
    isTextArea(element) ||
    isSelect(element)
  ) {
    const labels = Array.from(element.labels ?? [], (label) =>
      getText(label, { labeled: element }),
    );
    const text = clean(labels.join(" "));
    if (text) return text;
  }
  if (isInput(element) && /^(button|reset|submit)$/.test(element.type)) {
    return element.value;
  }
  const partName = nameElements[element.localName];
  const part =
    partName &&
    Array.from(element.children).find(
      ({ localName }) => localName === partName,
    );
  if (part) return getText(part);
  return element.getAttribute("alt")?.trim() ?? "";
}

function getName(element: Element, role: string) {
  const label = getLabel(element);
  if (label) return label;
  const isGridRow = role === "row" && !!element.closest("[role=grid]");
  const content = isGridRow || contentNameRoles.has(role);
  const text =
    (content && getText(element)) || element.getAttribute("title") || "";
  if (!text && namelessRoles.has(role)) return;
  return text;
}

/** Reads what people picked or typed in a control. */
function getValue(element: Element, role: string) {
  if (role === "slider") {
    return (
      element.getAttribute("aria-valuetext") ??
      element.getAttribute("aria-valuenow") ??
      (isInput(element) ? element.value : "")
    );
  }
  if (!fieldRoles.has(role)) return "";
  if (isSelect(element)) {
    return clean(element.selectedOptions[0]?.textContent ?? "");
  }
  if (isInput(element) && element.type === "password") {
    return "•".repeat(element.value.length);
  }
  if (isInput(element) || isTextArea(element)) return clean(element.value);
  // The content of a select button is its value, and not its name.
  return getText(element, { content: true });
}

function getPosition(element: Element) {
  const position = element.getAttribute("aria-posinset");
  const size = element.getAttribute("aria-setsize");
  if (position && size) return `${position} of ${size}`;
  const match = positions.find(({ item }) => element.matches(item));
  const list = match && element.closest(match.list);
  if (!list) return;
  const items = Array.from(list.querySelectorAll(match.item)).filter(
    // The items of a menu in this one have their own count.
    (item) => item.closest(match.list) === list && !isHiddenIn(item, list),
  );
  return `${items.indexOf(element) + 1} of ${items.length}`;
}

function getChecked(element: Element, role: string) {
  if (!checkRoles.has(role)) return null;
  // For a native control, the browser doesn't read the attribute.
  if (isInput(element) && /^(checkbox|radio)$/.test(element.type)) {
    return element.indeterminate ? "mixed" : String(element.checked);
  }
  return element.getAttribute("aria-checked") || "false";
}

function countItems(list: Element) {
  const items = Array.from(list.querySelectorAll("li, [role=listitem]")).filter(
    // The items of a list in this one don't count.
    (item) =>
      item.parentElement?.closest("ul, ol, [role=list]") === list &&
      !isHiddenIn(item, list),
  );
  return items.length;
}

function isReadOnly(element: Element) {
  if (isInput(element) || isTextArea(element)) return element.readOnly;
  return element.getAttribute("aria-readonly") === "true";
}

/** Without the attribute, the browser checks the value that people gave. */
function isInvalid(element: Element) {
  const invalid = element.getAttribute("aria-invalid");
  if (invalid) return invalid !== "false";
  if (!isInput(element) && !isTextArea(element)) return false;
  // An empty field is only required.
  const isEmpty = !/^(checkbox|radio)$/.test(element.type) && !element.value;
  return element.willValidate && !isEmpty && !element.validity.valid;
}

/**
 * Reads the name, the role, and the states of an element from its live
 * attributes, in this order: the value or the text, the level of a heading,
 * what it opens, the states, the position, the keys, and the description. A
 * placeholder isn't a name, so it's in the place of the value while a field is
 * empty.
 *
 * `drawings-heard.chrome.e2e.ts` compares it with what the browser gives to a
 * screen reader, so add a case there for each new role or state.
 */
export function readHeard(element: Element): Heard {
  const role = getRole(element);
  const get = (attribute: string) => element.getAttribute(attribute);
  const is = (attribute: string) => get(attribute) === "true";
  const states: string[] = [];
  const add = (state?: string | false | null) => {
    if (state) {
      states.push(state);
    }
  };
  const addState = (value: string | null, on: string, off?: string) => {
    add(value === "true" && on);
    add(value === "false" && off);
  };
  if (textRoles.has(role)) {
    add(getText(element, { content: true }));
  }
  add(getValue(element, role) || get("placeholder"));
  if (role === "heading") {
    add(`level ${get("aria-level") ?? element.localName.slice(1)}`);
  }
  if (role === "list") {
    const count = countItems(element);
    add(`${count} ${count === 1 ? "item" : "items"}`);
  }
  const popup = get("aria-haspopup") ?? "";
  // A combo box always opens a list, so only another popup is worth a word.
  if (role !== "combobox" || popup !== "listbox") {
    add(popupNames[popup]);
  }
  addState(get("aria-pressed"), "pressed", "not pressed");
  const checked = getChecked(element, role);
  if (role === "switch") {
    addState(checked, "on", "off");
  } else {
    addState(checked, "checked", "not checked");
    add(checked === "mixed" && "partly checked");
  }
  addState(
    isSelect(element) && !element.multiple ? "false" : get("aria-expanded"),
    "expanded",
    "collapsed",
  );
  add(selectRoles.has(role) && is("aria-selected") && "selected");
  add(currentNames[get("aria-current") ?? ""]);
  add(sortNames[get("aria-sort") ?? ""]);
  add((is("aria-required") || element.matches(":required")) && "required");
  add(fieldRoles.has(role) && isReadOnly(element) && "read only");
  add(isInvalid(element) && "invalid");
  const isDisabled =
    !!element.closest("[aria-disabled=true]") || element.matches(":disabled");
  add(isDisabled && "unavailable");
  add(is("aria-busy") && "busy");
  add(getPosition(element));
  add(get("aria-keyshortcuts"));
  add(
    getReferencedText(element, "aria-describedby") || get("aria-description"),
  );
  const isToggle = role === "button" && element.hasAttribute("aria-pressed");
  return {
    name: getName(element, role),
    role:
      get("aria-roledescription") ||
      (isToggle ? "toggle button" : getRoleName(role)),
    states,
  };
}

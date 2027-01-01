/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { getRoleName } from "#app/components/drawing/heard.ts";

/** Reads the lines of a screen reader in a drawing, each one in its parts. */
export function getHeard(container: Locator) {
  return container
    // A hidden line only keeps room for a longer text.
    .locator("[data-heard]:visible")
    .evaluateAll((lines) =>
      lines.map((line) =>
        Array.from(line.children, (part) => part.textContent ?? ""),
      ),
    );
}

// The browser gives only these roles the text of their content, and no name.
const textRoles = new Set(["alert", "listitem", "note", "status", "timer"]);

const textRoleNames = new Set(Array.from(textRoles, getRoleName));

// The browser gives no name to these roles when they don't need one.
const namelessRoles = new Set([
  ...textRoles,
  "article",
  "blockquote",
  "cell",
  "columnheader",
  "complementary",
  "figure",
  "generic",
  "gridcell",
  "list",
  "main",
  "paragraph",
  "row",
  "rowheader",
  "separator",
]);

// Chrome doesn't give these states to the tests.
const unknownStates = new Set([
  "current",
  "current date",
  "current location",
  "current page",
  "current step",
  "current time",
  "sorted ascending",
  "sorted descending",
]);

function clean(text?: string | number) {
  return String(text ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Reads what Chrome gives to assistive technologies for an element, in the
 * words of a drawing. With a page, it's the element that has the focus, or the
 * closest element around it.
 *
 * Chrome doesn't give some parts here: a position, the number of items in a
 * list, `aria-current`, `aria-sort`, `aria-valuetext`, the placeholder of a
 * field with a name, and whether a checkbox or a radio button is required.
 * `expectHeard` leaves them out.
 */
export async function getBrowserHeard(target: Page | Locator, around?: string) {
  const page = "page" in target ? target.page() : target;
  const closest = around ? `.closest(${JSON.stringify(around)})` : "";
  let expression = `document.activeElement${closest}`;
  if ("page" in target) {
    // The session below can only find an element through the page.
    await target.evaluate((element) =>
      Reflect.set(window, "heardElement", element),
    );
    expression = `window.heardElement${closest}`;
  }
  const client = await page.context().newCDPSession(page);
  const { result } = await client.send("Runtime.evaluate", { expression });
  const { objectId } = result;
  const { nodes } = await client.send("Accessibility.getPartialAXTree", {
    objectId,
    fetchRelatives: false,
  });
  const { nodes: tree } = await client.send("Accessibility.getFullAXTree");
  await client.detach();
  // The tree leaves out a plain inline element, but not its content.
  const nodesById = new Map(
    [...nodes, ...tree].map((node) => [node.nodeId, node]),
  );
  const getText = (id: string): string => {
    const node = nodesById.get(id);
    if (!node || node.role?.value === "ListMarker") return "";
    // The name of the element itself isn't a part of its text.
    const name = id === nodes[0]?.nodeId ? "" : node.name?.value;
    return name || (node.childIds ?? []).map(getText).join("");
  };
  const text = clean(getText(nodes[0]?.nodeId ?? ""));
  const [node] = nodes;
  expect(node?.role?.value).toBeTruthy();
  // Chrome leaves out a plain element, but not its text. An element that is
  // hidden has other reasons, and it stays an error.
  const isPlain =
    !!node?.ignoredReasons?.length &&
    node.ignoredReasons.every(({ name }) => name === "uninteresting");
  const role: string = isPlain ? "generic" : node?.role?.value;
  const properties = new Map<string, string>(
    node?.properties?.map(({ name, value }) => [name, String(value.value)]),
  );
  const is = (property: string) => properties.get(property) === "true";
  const isText = role === "generic" || role === "paragraph";
  const isPlaceholder = node?.name?.sources?.some(
    ({ type, superseded, value }) =>
      type === "placeholder" && !superseded && value,
  );
  const name = clean(isText ? text : node?.name?.value);
  const pressed = properties.get("pressed");
  const checked = properties.get("checked");
  const expanded = properties.get("expanded");
  const popup = properties.get("hasPopup");
  const heard: string[] = [];
  if (isPlaceholder || (!name && !namelessRoles.has(role))) {
    heard.push("no name");
  } else if (name) {
    heard.push(name);
  }
  heard.push(
    properties.get("roledescription") ??
      (pressed ? "toggle button" : getRoleName(role)),
  );
  if (textRoles.has(role) && text) {
    heard.push(text);
  }
  const value = clean(node?.value?.value);
  if (value) {
    heard.push(value);
  } else if (isPlaceholder) {
    heard.push(name);
  }
  if (role === "heading") {
    heard.push(`level ${properties.get("level")}`);
  }
  // Chrome says that a native select opens a menu.
  const isList = role === "combobox" && /^(listbox|menu)$/.test(popup ?? "");
  if (popup && !isList) {
    heard.push(`opens a ${popup === "listbox" ? "list" : popup}`);
  }
  if (pressed) {
    heard.push(pressed === "true" ? "pressed" : "not pressed");
  }
  if (checked === "mixed") {
    heard.push("partly checked");
  } else if (checked && role === "switch") {
    heard.push(checked === "true" ? "on" : "off");
  } else if (checked) {
    heard.push(checked === "true" ? "checked" : "not checked");
  }
  if (expanded) {
    heard.push(expanded === "true" ? "expanded" : "collapsed");
  }
  if (is("selected")) {
    heard.push("selected");
  }
  if (is("required")) {
    heard.push("required");
  }
  if (is("readonly")) {
    heard.push("read only");
  }
  if (is("invalid")) {
    heard.push("invalid");
  }
  if (is("disabled")) {
    heard.push("unavailable");
  }
  if (properties.get("busy") === "1" || is("busy")) {
    heard.push("busy");
  }
  const shortcuts = properties.get("keyshortcuts");
  if (shortcuts) {
    heard.push(shortcuts);
  }
  if (node?.description?.value) {
    heard.push(clean(node.description.value));
  }
  return heard;
}

/** Finds the text of a status or a list item, which comes after its role. */
function getTextIndex(heard: string[]) {
  const index = heard.findIndex((part) => textRoleNames.has(part));
  return index === 0 || index === 1 ? index + 1 : -1;
}

/** Leaves out the parts of a line that Chrome doesn't give to the tests. */
export async function getKnownHeard(element: Locator, heard: string[]) {
  const texts = await element.evaluate((element) => ({
    value: element.getAttribute("aria-valuetext"),
    number:
      element.getAttribute("aria-valuenow") ??
      (element instanceof HTMLInputElement ? element.value : ""),
    placeholder: element.getAttribute("placeholder"),
  }));
  const hasName = heard[0] !== "no name";
  const isCheckbox = ["checkbox", "switch", "radio button"].some((role) =>
    heard.includes(role),
  );
  const textIndex = getTextIndex(heard);
  return heard
    .filter((part, index) => {
      // A name, such as the one of a slide, can look like a position.
      if (!index) return true;
      // So can the text of a status.
      if (index === textIndex) return !unknownStates.has(part);
      if (/^\d+ of \d+$/.test(part)) return false;
      if (/^\d+ items?$/.test(part)) return false;
      if (unknownStates.has(part)) return false;
      if (part === "required" && isCheckbox) return false;
      return !(hasName && part === texts.placeholder);
    })
    .map((part) => (part === texts.value ? texts.number : part));
}

/** Checks that Chrome gives the same to assistive technologies as a line. */
export async function expectBrowserHeard(
  element: Locator,
  heard: string[],
  message?: string,
) {
  const browserHeard = await getBrowserHeard(element);
  const knownHeard = await getKnownHeard(element, heard);
  // Chrome gives the text of each box alone, without the spaces between them.
  const isText = getTextIndex(heard) > 0 || heard[1] === "text";
  const join = (parts: string[]) =>
    isText ? parts.map((part) => part.replace(/\s/g, "")) : parts;
  expect(join(browserHeard), message).toEqual(join(knownHeard));
}

/**
 * Checks that one line of a drawing has these parts, and that Chrome gives the
 * same to assistive technologies for the element that the line is about.
 */
export async function expectHeard(
  line: Locator,
  element: Locator,
  heard: string[],
) {
  // The script of a drawing can take longer than an assertion waits.
  await expect.poll(() => getHeard(line), { timeout: 15_000 }).toEqual([heard]);
  await expectBrowserHeard(element, heard);
}

/** Scrolls to a drawing with lines of a screen reader, and waits for them. */
export async function showHeardDrawing(page: Page, name: string) {
  const figure = page.getByRole("figure", { name });
  await figure.scrollIntoViewIfNeeded();
  // The lines show once the script of the drawing measured it.
  await expect
    .poll(async () => (await getHeard(figure)).length, { timeout: 15_000 })
    .toBeGreaterThan(0);
  return figure;
}

/** Checks that an action moves nothing around a drawing, and cuts nothing. */
export async function expectSameHeight(
  figure: Locator,
  action: () => Promise<unknown>,
) {
  const getHeight = () =>
    figure.evaluate((element) => element.getBoundingClientRect().height);
  const height = await getHeight();
  const heard = await getHeard(figure);
  await action();
  await expect.poll(() => getHeard(figure)).not.toEqual(heard);
  expect(await getHeight()).toBe(height);
  const cut = await figure
    .locator("[data-heard]:visible, code, p")
    .evaluateAll((elements) => {
      const page = document.documentElement.clientWidth;
      return elements
        .filter((element) => element.getBoundingClientRect().right > page)
        .map((element) => element.textContent);
    });
  expect(cut).toEqual([]);
}

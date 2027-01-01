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

const roleNames: Record<string, string> = {
  tablist: "tab list",
  tabpanel: "tab panel",
};

/**
 * Reads what Chrome gives to assistive technologies for the element that has
 * the focus, or for the closest element around it, in the words of a drawing.
 * Chrome doesn't give the position of a tab here.
 */
export async function getBrowserHeard(page: Page, around?: string) {
  const client = await page.context().newCDPSession(page);
  const closest = around ? `.closest(${JSON.stringify(around)})` : "";
  const { result } = await client.send("Runtime.evaluate", {
    expression: `document.activeElement${closest}`,
  });
  const { nodes } = await client.send("Accessibility.getPartialAXTree", {
    objectId: result.objectId,
    fetchRelatives: false,
  });
  await client.detach();
  const [node] = nodes;
  expect(node?.role?.value).toBeTruthy();
  const properties = new Map(
    node?.properties?.map(({ name, value }) => [name, String(value.value)]),
  );
  const role: string = node?.role?.value;
  const pressed = properties.get("pressed");
  const expanded = properties.get("expanded");
  const heard = [
    node?.name?.value || "no name",
    pressed ? "toggle button" : (roleNames[role] ?? role),
  ];
  if (pressed) {
    heard.push(pressed === "true" ? "pressed" : "not pressed");
  }
  if (expanded) {
    heard.push(expanded === "true" ? "expanded" : "collapsed");
  }
  if (properties.get("selected") === "true") {
    heard.push("selected");
  }
  if (properties.get("disabled") === "true") {
    heard.push("unavailable");
  }
  if (node?.description?.value) {
    heard.push(String(node.description.value));
  }
  return heard;
}

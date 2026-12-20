import { expect, test, beforeEach } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { setChecked, flushFrames } from "#app/test-utils/browser.ts";
import { getPanel, selectScenario } from "./browser.test-helper.ts";

/**
 * Reads, on each element of the page, the custom properties that the conditions
 * of the page's container queries name, by element and property. Skips buttons,
 * whose hover state changes with each click.
 */
function readQueriedProperties() {
  const names = new Set<string>();
  const collectNames = (rules: CSSRuleList) => {
    for (const rule of rules) {
      if (rule instanceof CSSContainerRule) {
        for (const [name] of rule.conditionText.matchAll(/--[\w-]+/g)) {
          names.add(name);
        }
      }
      // A style rule with nested rules isn't a grouping rule in browsers.
      if (rule instanceof CSSGroupingRule || rule instanceof CSSStyleRule) {
        collectNames(rule.cssRules);
      }
    }
  };
  for (const sheet of document.styleSheets) {
    collectNames(sheet.cssRules);
  }
  const entries: Array<[string, string]> = [];
  const elements = document.body.querySelectorAll("*");
  for (const [index, element] of elements.entries()) {
    if (element.closest("button")) continue;
    const style = getComputedStyle(element);
    const label = `${index} ${element.localName}.${element.classList[0] ?? ""}`;
    for (const name of names) {
      entries.push([`${label} ${name}`, style.getPropertyValue(name)]);
    }
  }
  return Object.fromEntries(entries);
}

/** Lists the keys whose values differ between two readings. */
function getChangedKeys(
  before: Record<string, string>,
  after: Record<string, string>,
) {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...keys].filter((key) => before[key] !== after[key]);
}

interface ExpectToggleKeepsQueriedPropertiesParams {
  panel: Locator;
  toggle: Locator;
  open: boolean;
}

/**
 * Closes and opens a sidebar, or opens and closes it, and expects that no
 * custom property that a style query names changes on any element.
 */
async function expectToggleKeepsQueriedProperties({
  panel,
  toggle,
  open,
}: ExpectToggleKeepsQueriedPropertiesParams) {
  const expectOpen = async (value: boolean) => {
    if (value) {
      await expect.element(panel).toBeVisible();
    } else {
      await expect.element(panel).not.toBeVisible();
    }
  };
  await expectOpen(open);
  const before = readQueriedProperties();
  await toggle.click();
  await expectOpen(!open);
  const toggled = readQueriedProperties();
  expect(getChangedKeys(before, toggled)).toEqual([]);
  await toggle.click();
  await expectOpen(open);
  const restored = readQueriedProperties();
  expect(getChangedKeys(toggled, restored)).toEqual([]);
}

beforeEach(() => page.viewport(1440, 900));

// https://github.com/ariakit/ariakit/issues/7532
test("keeps the page scroll position when nested main content updates", async () => {
  await selectScenario("nested");
  const button = page.getByRole("button", { name: "Add update" });
  button.element().scrollIntoView({ block: "center" });
  await expect.element(button).toBeInViewport();
  const scroll = window.scrollY;
  expect(scroll).toBeGreaterThan(0);
  await button.click();
  await expect
    .element(page.getByText("Updates: 1", { exact: true }))
    .toBeVisible();
  // The update is committed above, but WebKit can reset scroll when the
  // resulting container query layout runs on the next rendered frame.
  await flushFrames();
  expect(window.scrollY).toBeCloseTo(scroll, 0);
});

// WebKit resolves the style of every element inside an element where a custom
// property that a style query names changes. When the shell changed one, each
// sidebar toggle restyled the whole page.
// https://github.com/WebKit/WebKit/blob/3c5ae449825e18dafbb23316dcbea13e19e6cb2b/Source/WebCore/style/StyleTreeResolver.cpp#L316-L328
test("changes no value that a style query names when sidebars toggle", async () => {
  const sidebars = [
    { name: "Documentation", toggle: "Toggle sidebar", open: true },
    { name: "On this page", toggle: "Toggle table of contents", open: false },
  ];
  for (const { name, toggle, open } of sidebars) {
    await expectToggleKeepsQueriedProperties({
      panel: getPanel(name),
      toggle: page.getByRole("button", { name: toggle }),
      open,
    });
  }
});

// Only the main of the page shell holds a shell that queries main. The window
// main around it doesn't publish the state of the window sidebars, which the
// chat doesn't read.
test("changes no value that a style query names when window sidebars toggle around a page shell", async () => {
  await selectScenario("center");
  await setChecked(page.getByRole("checkbox", { name: "Page shell" }), true);
  await expect
    .element(page.getByRole("group", { name: "Conversation" }))
    .toBeVisible();
  const sidebars = [
    { name: "Start sidebar", open: true },
    { name: "End sidebar", open: false },
  ];
  for (const { name, open } of sidebars) {
    await expectToggleKeepsQueriedProperties({
      panel: getPanel(name),
      toggle: page.getByRole("checkbox", { name }),
      open,
    });
  }
});

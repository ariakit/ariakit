import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { flushFrames, withFramework } from "#app/test-utils/preview.ts";
import { getPanel, selectScenario } from "./test-helpers.ts";

/**
 * Reads, on each element of the page, the custom properties that the conditions
 * of the page's container queries name, by element and property. Skips buttons,
 * whose hover state changes with each click.
 */
function readQueriedProperties(page: Page) {
  return page.evaluate(() => {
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
  });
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
  page: Page;
  panel: Locator;
  toggle: Locator;
  open: boolean;
}

/**
 * Closes and opens a sidebar, or opens and closes it, and expects that no
 * custom property that a style query names changes on any element.
 */
async function expectToggleKeepsQueriedProperties({
  page,
  panel,
  toggle,
  open,
}: ExpectToggleKeepsQueriedPropertiesParams) {
  await expect(panel).toBeVisible({ visible: open });
  const before = await readQueriedProperties(page);
  await toggle.click();
  await expect(panel).toBeVisible({ visible: !open });
  const toggled = await readQueriedProperties(page);
  expect(getChangedKeys(before, toggled)).toEqual([]);
  await toggle.click();
  await expect(panel).toBeVisible({ visible: open });
  const restored = await readQueriedProperties(page);
  expect(getChangedKeys(toggled, restored)).toEqual([]);
}

withFramework(import.meta.dirname, async ({ test }) => {
  test.use({ viewport: { width: 1440, height: 900 } });

  // https://github.com/ariakit/ariakit/issues/7532
  test("keeps the page scroll position when nested main content updates", async ({
    page,
    q,
  }) => {
    await selectScenario(q, "nested");
    const button = q.button("Add update");
    await button.evaluate((node) => node.scrollIntoView({ block: "center" }));
    await expect(button).toBeInViewport();
    const scroll = await page.evaluate(() => window.scrollY);
    expect(scroll).toBeGreaterThan(0);
    await button.click();
    await expect(q.text("Updates: 1", { exact: true })).toBeVisible();
    // The update is committed above, but WebKit can reset scroll when the
    // resulting container query layout runs on the next rendered frame.
    await flushFrames(page);
    expect(await page.evaluate(() => window.scrollY)).toBeCloseTo(scroll, 0);
  });

  // WebKit resolves the style of every element inside an element where a custom
  // property that a style query names changes. When the shell changed one, each
  // sidebar toggle restyled the whole page.
  // https://github.com/WebKit/WebKit/blob/3c5ae449825e18dafbb23316dcbea13e19e6cb2b/Source/WebCore/style/StyleTreeResolver.cpp#L316-L328
  test("changes no value that a style query names when sidebars toggle", async ({
    page,
    q,
  }) => {
    const sidebars = [
      { name: "Documentation", toggle: "Toggle sidebar", open: true },
      { name: "On this page", toggle: "Toggle table of contents", open: false },
    ];
    for (const { name, toggle, open } of sidebars) {
      await expectToggleKeepsQueriedProperties({
        page,
        panel: getPanel(q, name),
        toggle: q.button(toggle),
        open,
      });
    }
  });

  // Only the main of the page shell holds a shell that queries main. The window
  // main around it doesn't publish the state of the window sidebars, which the
  // chat doesn't read.
  test("changes no value that a style query names when window sidebars toggle around a page shell", async ({
    page,
    q,
  }) => {
    await selectScenario(q, "center");
    await q.checkbox("Page shell").check();
    await expect(q.group("Conversation")).toBeVisible();
    const sidebars = [
      { name: "Start sidebar", open: true },
      { name: "End sidebar", open: false },
    ];
    for (const { name, open } of sidebars) {
      await expectToggleKeepsQueriedProperties({
        page,
        panel: getPanel(q, name),
        toggle: q.checkbox(name),
        open,
      });
    }
  });
});

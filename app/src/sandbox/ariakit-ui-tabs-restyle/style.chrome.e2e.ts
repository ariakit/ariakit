import type { Page } from "@playwright/test";
import { flushFrames, withFramework } from "#app/test-utils/preview.ts";
import {
  largestStyleRecalculation,
  totalStyleRecalculation,
} from "#app/test-utils/style.ts";

// The transitions of a tab change, such as the travel of the glider and the
// fade of the panels, restyle elements on each frame until they end. An
// animation that follows a scroll position never ends.
function countRunningAnimations(page: Page) {
  return page.evaluate(
    () =>
      document
        .getAnimations()
        .filter(
          ({ playState, timeline }) =>
            playState === "running" && timeline instanceof DocumentTimeline,
        ).length,
  );
}

withFramework(import.meta.dirname, async ({ test }) => {
  test.beforeEach(async ({ page }) => {
    // Size containers move style work into layout, where Chrome omits the
    // element count. Remove that boundary for this count-only probe.
    await page.addStyleTag({
      content: "* { container-type: normal !important; }",
    });
    // The probe stylesheet must finish its own invalidation before tracing.
    await flushFrames(page);
  });

  // A :has() check on an ancestor of the tabs that reads the pointer state of a
  // tab, such as `.ui-tabs:has(… :hover) > &`, restyles that ancestor's subtree
  // on each hover. A :has() before a universal selector anywhere in the
  // stylesheet makes it the whole subtree, panels included.
  test("keeps the panel styles cached when a tab is hovered", async ({
    page,
  }) => {
    const limit = (await page.locator("*").count()) / 10;
    const count = await largestStyleRecalculation(page, () =>
      page.getByRole("tab", { name: "Onboarding" }).hover(),
    );
    await test
      .expect(
        page
          .getByRole("tab", { name: "Onboarding" })
          .locator("xpath=preceding-sibling::*[1]"),
      )
      .toHaveCSS("opacity", "0");
    test.expect(count).toBeLessThan(limit);
  });

  // Chrome shares one invalidation set for every :has() that isn't in the last
  // compound of its selector. A rule anywhere in the stylesheet with such a
  // :has() before a compound without a class, tag, or attribute, such as
  // `.a:has(.b) > *`, makes that set restyle the whole subtree of each anchor
  // whose :has() state changes. The probe anchor has plain children that no
  // rule reads, so only such a rule restyles them.
  test("restyles only what a :has() rule reads when its anchor changes", async ({
    page,
  }) => {
    const children = 200;
    await page.evaluate((count) => {
      const anchor = document.createElement("div");
      anchor.className = "has-probe-anchor";
      for (let i = 0; i < count; i++) {
        anchor.append(document.createElement("div"));
      }
      const input = document.createElement("input");
      input.type = "checkbox";
      input.setAttribute("aria-label", "Has probe");
      const target = document.createElement("span");
      target.className = "has-probe-target";
      anchor.append(input, target);
      document.body.append(anchor);
    }, children);
    await page.addStyleTag({
      content:
        ".has-probe-anchor:has(:checked) .has-probe-target { color: red; }",
    });
    // The probe stylesheet must finish its own invalidation before tracing.
    await flushFrames(page);
    const checkbox = page.getByRole("checkbox", { name: "Has probe" });
    const count = await largestStyleRecalculation(page, async () => {
      await checkbox.click();
      await test.expect(checkbox).toBeChecked();
    });
    test.expect(count).toBeLessThan(children / 2);
  });

  // The same rules restyle those subtrees on each frame of a tab change, as the
  // panels show and hide and the glider travels, when a :has() reads the
  // selected tab or the hidden panels. The count includes every frame of the
  // transitions, where the panel that shows, the tab row, and the glider take
  // about two fifths of the page.
  test("keeps unrelated styles cached when a tab is selected", async ({
    page,
  }) => {
    const limit = ((await page.locator("*").count()) * 2) / 3;
    const count = await totalStyleRecalculation(page, async () => {
      await page.getByRole("tab", { name: "Sales" }).click();
      await test
        .expect(page.getByRole("tabpanel", { name: "Sales" }))
        .toBeVisible();
      await test
        .expect(page.getByRole("tabpanel", { name: "Support" }))
        .toBeHidden();
      await test.expect.poll(() => countRunningAnimations(page)).toBe(0);
    });
    test.expect(count).toBeLessThan(limit);
  });
});

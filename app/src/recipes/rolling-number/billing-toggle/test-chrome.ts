import type { Locator } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";
import { getShownDigits, pauseRolls } from "#app/test-utils/rolling-number.ts";

/**
 * Clicks a radio in the page and returns how many digits of the prices roll on
 * the next frame.
 */
async function getRollsAfterClick(radio: Locator, prices: Locator) {
  const list = await prices.elementHandle();
  return radio.evaluate(async (element, list) => {
    if (element instanceof HTMLElement) {
      element.click();
    }
    await new Promise(requestAnimationFrame);
    const animations = list?.getAnimations({ subtree: true }) ?? [];
    return animations.filter(
      (animation) =>
        animation instanceof CSSTransition &&
        animation.transitionProperty === "translate" &&
        animation.playState === "running",
    ).length;
  }, list);
}

withFramework(import.meta.dirname, async ({ test }) => {
  test("rolls the prices with the billing period", async ({ page, q }) => {
    const prices = page.locator(".ui-rolling-number");
    const [starter, team] = await prices.all();
    if (!starter || !team) throw new Error("The example has two prices");
    // The badge covers the middle of the segment, so the click goes near its
    // start, on the text.
    const yearly = q.radio("Yearly Save 20%");
    const box = await yearly.boundingBox();
    await yearly.click({ position: { x: 16, y: (box?.height ?? 0) / 2 } });
    await test.expect(yearly).toBeChecked();
    // The hidden text layer of each price is not in the inner text.
    await test
      .expect(prices)
      .toHaveText(["$12", "$29"], { useInnerText: true });
    await pauseRolls(page.locator("ul"), 1);
    test.expect(await getShownDigits(starter)).toBe("12");
    test.expect(await getShownDigits(team)).toBe("29");
    await q.radio("Monthly").click();
    await test
      .expect(prices)
      .toHaveText(["$15", "$36"], { useInnerText: true });
    await pauseRolls(page.locator("ul"), 1);
    test.expect(await getShownDigits(starter)).toBe("15");
    test.expect(await getShownDigits(team)).toBe("36");
  });

  test("starts the rolls at once in both directions", async ({ page, q }) => {
    const prices = page.locator("ul");
    const yearly = q.radio("Yearly Save 20%");
    test.expect(await getRollsAfterClick(yearly, prices)).toBeGreaterThan(0);
    await test.expect(yearly).toBeChecked();
    // Wait for the rolls and the Glider to stop, as people do before they go
    // back. Then the Glider moves a copy of the checked Yearly radio, which
    // must not keep the Yearly prices.
    await page.evaluate(() =>
      Promise.allSettled(
        document.getAnimations().map((animation) => animation.finished),
      ),
    );
    const monthly = q.radio("Monthly");
    test.expect(await getRollsAfterClick(monthly, prices)).toBeGreaterThan(0);
  });
});

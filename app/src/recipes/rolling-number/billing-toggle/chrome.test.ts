import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";
import {
  getShownDigits,
  pauseRolls,
} from "#app/test-utils/browser/rolling-number.ts";

/**
 * Clicks a radio in the page and returns how many digits of the prices roll on
 * the next frame.
 */
async function getRollsAfterClick(radio: Locator, prices: Locator) {
  const list = prices.element();
  const element = radio.element();
  if (element instanceof HTMLElement) {
    element.click();
  }
  await new Promise(requestAnimationFrame);
  const animations = list.getAnimations({ subtree: true });
  return animations.filter(
    (animation) =>
      animation instanceof CSSTransition &&
      animation.transitionProperty === "translate" &&
      animation.playState === "running",
  ).length;
}

test("rolls the prices with the billing period", async () => {
  const prices = page.getByCss(".ui-rolling-number");
  const [starter, team] = prices.all();
  if (!starter || !team) throw new Error("The example has two prices");
  // The badge covers the middle of the segment, so the click goes near its
  // start, on the text.
  const yearly = page.getByRole("radio", { name: "Yearly Save 20%" });
  const box = getBox(yearly);
  await yearly.click({ position: { x: 16, y: box.height / 2 } });
  await expect.element(yearly).toBeChecked();
  // The hidden text layer of each price is not in the inner text.
  await expect
    .poll(() =>
      prices
        .elements()
        .map((element) =>
          element instanceof HTMLElement
            ? element.innerText
            : element.textContent,
        ),
    )
    .toEqual(["$12", "$28"]);
  pauseRolls(page.getByCss("ul").element(), 1);
  expect(getShownDigits(starter.element())).toBe("12");
  expect(getShownDigits(team.element())).toBe("28");
  await page.getByRole("radio", { name: "Monthly" }).click();
  await expect
    .poll(() =>
      prices
        .elements()
        .map((element) =>
          element instanceof HTMLElement
            ? element.innerText
            : element.textContent,
        ),
    )
    .toEqual(["$15", "$35"]);
  pauseRolls(page.getByCss("ul").element(), 1);
  expect(getShownDigits(starter.element())).toBe("15");
  expect(getShownDigits(team.element())).toBe("35");
});

test("starts the rolls at once in both directions", async () => {
  const prices = page.getByCss("ul");
  const yearly = page.getByRole("radio", { name: "Yearly Save 20%" });
  expect(await getRollsAfterClick(yearly, prices)).toBeGreaterThan(0);
  await expect.element(yearly).toBeChecked();
  // Wait for the rolls and the Glider to stop, as people do before they go
  // back. Then the Glider moves a copy of the checked Yearly radio, which must
  // not keep the Yearly prices.
  await Promise.allSettled(
    document.getAnimations().map((animation) => animation.finished),
  );
  const monthly = page.getByRole("radio", { name: "Monthly" });
  expect(await getRollsAfterClick(monthly, prices)).toBeGreaterThan(0);
});

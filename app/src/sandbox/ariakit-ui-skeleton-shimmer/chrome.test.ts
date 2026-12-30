import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { setChecked } from "#app/test-utils/browser.ts";

function getShimmerStyles() {
  return document.getAnimations().flatMap((animation) => {
    if (!(animation instanceof CSSAnimation)) return [];
    if (animation.animationName !== "ui-skeleton-shimmer") return [];
    const effect = animation.effect;
    if (!(effect instanceof KeyframeEffect)) return [];
    if (!effect.target) return [];
    const style = getComputedStyle(effect.target, effect.pseudoElement);
    return [{ direction: style.animationDirection, scale: style.scale }];
  });
}

function getShimmerDirections() {
  const styles = getShimmerStyles();
  return styles.map((style) => style.direction);
}

// Only the scale of the layers tells whether they mirror the highlight band.
function getShimmerScales() {
  const styles = getShimmerStyles();
  return [...new Set(styles.map((style) => style.scale))];
}

// The simulated request stays pending until the test ends, so the assertions
// don't race its latency on a slow runner.
// https://github.com/ariakit/ariakit/issues/8022
async function reloadAndKeepLoading() {
  await setChecked(page.getByRole("checkbox", { name: "Keep loading" }), true);
  await page.getByRole("button", { name: "Reload" }).click();
  await expect
    .element(page.getByRole("region", { name: "People" }))
    .toHaveAttribute("aria-busy", "true");
}

// The region turns busy as soon as loading starts, but the parts stay pending
// until a timer shows the placeholders, so the shimmer starts slightly later.
async function expectShimmer() {
  await expect.poll(() => getShimmerDirections().length).toBeGreaterThan(0);
}

// https://github.com/ariakit/ariakit/issues/8015
test("reverses the shimmer in right-to-left documents", async () => {
  await expect.element(page.getByText("Person 1")).toBeVisible();
  // Sets the direction the way a right-to-left app would.
  document.documentElement.dir = "rtl";
  await reloadAndKeepLoading();
  await expectShimmer();
  // Every part moves the highlight from the start edge, so all of them run the
  // animation in reverse.
  const directions = getShimmerDirections();
  expect(new Set(directions)).toEqual(new Set(["reverse"]));
});

test("mirrors the highlight band in right-to-left documents", async () => {
  await expect.element(page.getByText("Person 1")).toBeVisible();
  await reloadAndKeepLoading();
  await expectShimmer();
  expect(getShimmerScales()).toEqual(["none"]);
  // Sets the direction the way a right-to-left app would.
  document.documentElement.dir = "rtl";
  // The shimmer moves the other way, so every part mirrors the band, and its
  // sharp edge leads on the left.
  expect(getShimmerScales()).toEqual(["-1 1"]);
});

// https://github.com/ariakit/ariakit/issues/8015
test("keeps the shimmer in step in a nested direction", async () => {
  const people = page.getByRole("region", { name: "People" });
  await expect.element(page.getByText("Person 1")).toBeVisible();
  // Sets the directions the way a right-to-left app would when it embeds
  // left-to-right content.
  document.documentElement.dir = "rtl";
  people.element().setAttribute("dir", "ltr");
  await reloadAndKeepLoading();
  await expectShimmer();
  const directions = getShimmerDirections();
  expect(new Set(directions).size).toBe(1);
});

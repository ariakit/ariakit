import { expect, test } from "vitest";
import { page, commands } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/7480
test("disables indeterminate progress animations with reduced motion", async () => {
  await commands.emulateMedia({ reducedMotion: "reduce" });
  for (const name of [
    "Loading results",
    "Custom bar",
    "Loading preview",
    "Custom ring",
  ]) {
    const progress = page.getByRole("progressbar", { name });
    await expect.element(progress).not.toHaveAttribute("aria-valuenow");
    await expect
      .element(progress.getByCss(":scope > :first-child"))
      .toHaveStyle("animation-name: none");
  }
});

// https://github.com/ariakit/ariakit/issues/7480
test("animates unknown progress and stops when the value is known", async () => {
  await commands.emulateMedia({ reducedMotion: "no-preference" });
  const bar = page.getByRole("progressbar", { name: "Loading results" });
  const ring = page.getByRole("progressbar", { name: "Loading preview" });
  const barFill = bar.getByCss(":scope > :first-child");
  const ringFill = ring.getByCss(":scope > :first-child");
  const rtlFill = page
    .getByRole("progressbar", { name: "Custom bar" })
    .getByCss(":scope > :first-child");
  const readMotion = () => [
    getComputedStyle(barFill.element()).translate,
    getComputedStyle(ringFill.element()).transform,
    getComputedStyle(rtlFill.element()).translate,
  ];
  await expect.element(barFill).toHaveStyle("animation-name: ui-progress");
  await expect.element(ringFill).toHaveStyle("animation-name: spin");
  await expect.element(rtlFill).toHaveStyle("animation-direction: reverse");
  const initial = readMotion();
  await expect
    .poll(() => {
      const current = readMotion();
      return current.every((value, index) => value !== initial[index]);
    })
    .toBe(true);

  await page.getByRole("button", { name: "Set progress" }).click();
  for (const progress of [bar, ring]) {
    await expect.element(progress).toHaveAttribute("aria-valuenow", "0.6");
    await expect
      .element(progress.getByCss(":scope > :first-child"))
      .toHaveStyle("animation-name: none");
  }

  await page.getByRole("button", { name: "Restart" }).click();
  await expect.element(bar).not.toHaveAttribute("aria-valuenow");
  await expect.element(ring).not.toHaveAttribute("aria-valuenow");
  await expect.element(barFill).toHaveStyle("animation-name: ui-progress");
  await expect.element(ringFill).toHaveStyle("animation-name: spin");
  await commands.emulateMedia({ reducedMotion: "reduce" });
  await expect.element(barFill).toHaveStyle("animation-name: none");
  await expect.element(ringFill).toHaveStyle("animation-name: none");
});

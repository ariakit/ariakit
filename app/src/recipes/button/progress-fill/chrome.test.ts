import { expect, onTestFinished, test, vi } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

function getPercent(button: Locator) {
  const { textContent } = button.getByText(/^\d+%$/).element();
  return Number.parseInt(textContent ?? "", 10);
}

/** Returns how much of the button the fill covers, from 0 to 1. */
function getFill(button: Locator) {
  const fill = button.element().querySelector(":scope > [style*='width']");
  if (!fill) return 0;
  return fill.getBoundingClientRect().width / getBox(button).width;
}

test("fills with the progress, cancels, and offers to restart", async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const download = page.getByRole("button", { name: "Update now" });
  const cancel = page.getByRole("button", { name: "Cancel" });
  const restart = page.getByRole("button", { name: "Restart now" });
  const status = page.getByRole("status");
  await expect.element(download).toHaveAccessibleDescription("128 MB");
  const box = getBox(download).toJSON();
  expect(getFill(download)).toBe(0);

  await download.click();
  await expect.element(cancel).toHaveAccessibleDescription(/^\d+% downloaded$/);
  await expect.element(status).toHaveTextContent("Downloading the update");
  // Waiting for a state also moves the fake timers, so the exact percentage can
  // differ.
  const before = getPercent(cancel);
  await vi.advanceTimersByTimeAsync(150 * 5);
  await expect
    .poll(() => getPercent(cancel))
    .toBeGreaterThanOrEqual(before + 20);
  // The description follows the visible percentage only at each quarter.
  await vi.advanceTimersByTimeAsync(150 * 2);
  await expect
    .element(cancel)
    .toHaveAccessibleDescription(/^(25|50|75)% downloaded$/);
  expect(getBox(cancel).toJSON()).toEqual(box);
  // The fill takes a moment to reach the percentage.
  await expect
    .poll(() => getFill(cancel) - getPercent(cancel) / 100)
    .toBeCloseTo(0, 2);

  await cancel.click();
  await expect.element(download).toHaveAccessibleDescription("128 MB");
  await expect.element(status).toHaveTextContent("");

  // A new download starts from zero.
  await download.click();
  await expect.element(cancel).toBeVisible();
  expect(getPercent(cancel)).toBeLessThan(before + 20);
  await vi.advanceTimersByTimeAsync(150 * 25);
  await expect.element(restart).toHaveAccessibleDescription("128 MB");
  await expect.element(status).toHaveTextContent("The update is ready");
  expect(getBox(restart).toJSON()).toEqual(box);
  // The fill would cover the color that the button gets under the pointer.
  expect(getFill(restart)).toBe(0);
});

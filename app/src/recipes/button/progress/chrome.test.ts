import { expect, onTestFinished, test, vi } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

function getPercent(button: Locator) {
  const { textContent } = button.getByText(/^\d+%$/).element();
  return Number.parseInt(textContent ?? "", 10);
}

test("reports the progress, cancels, and offers to open the file", async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const download = page.getByRole("button", { name: "Download" });
  const cancel = page.getByRole("button", { name: "Cancel" });
  const open = page.getByRole("button", { name: "Open" });
  const status = page.getByRole("status");
  await expect.element(download).toHaveAccessibleDescription("128 MB");
  const box = getBox(download).toJSON();

  await download.click();
  await expect.element(cancel).toHaveAccessibleDescription(/^\d+% downloaded$/);
  await expect.element(status).toHaveTextContent("Downloading the video");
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

  await cancel.click();
  await expect.element(download).toHaveAccessibleDescription("128 MB");
  await expect.element(status).toHaveTextContent("");

  // A new download starts from zero.
  await download.click();
  await expect.element(cancel).toBeVisible();
  expect(getPercent(cancel)).toBeLessThan(before + 20);
  await vi.advanceTimersByTimeAsync(150 * 25);
  await expect.element(open).toHaveAccessibleDescription("128 MB");
  await expect.element(status).toHaveTextContent("The video is ready");
  expect(getBox(open).toJSON()).toEqual(box);
});

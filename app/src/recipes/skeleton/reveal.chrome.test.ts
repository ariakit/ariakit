import { beforeAll, expect, test, vi } from "vitest";
import { page } from "vitest/browser";

// Pause the simulated request before the example mounts. Leave the browser free
// to render CSS animations while the reveal timers are paused.
beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  return () => vi.useRealTimers();
});

test("fades in the text that replaces a line", async () => {
  // The simulated request takes 1.5 seconds.
  await vi.advanceTimersByTimeAsync(1500);
  const handle = page.getByText("@maya");
  // React schedules a timer after each render. Stop as soon as the handle
  // appears, before its reveal ends.
  await vi.waitFor(() => expect(handle.element()).toBeVisible(), {
    interval: 10,
  });
  expect(getComputedStyle(handle.element()).animationName).toBe(
    "ui-skeleton-reveal",
  );
});

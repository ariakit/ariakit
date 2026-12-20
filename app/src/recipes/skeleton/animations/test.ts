import { beforeAll, expect, test, vi } from "vitest";
import { page } from "vitest/browser";

// Placeholders stay for at least 200 ms after they show.
const SKELETON_MIN_DURATION = 200;
const loading = page.getByRole("checkbox", { name: "Loading" });

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  return () => vi.useRealTimers();
});

test("shows the placeholders for a load right after the content", async () => {
  const content = page.getByText("Late Night Drive");
  await loading.click();
  await vi.advanceTimersByTimeAsync(SKELETON_MIN_DURATION);
  // React schedules each timer after a render. Advance the clock in small steps
  // so the next load starts as soon as the content appears.
  await vi.waitFor(() => expect(content.length).toBeGreaterThan(0), {
    interval: 10,
  });
  await loading.click();
  await expect.element(content).toHaveLength(0);
  const loadTime = Date.now();
  // Only the pending marker tells whether the placeholders are painted.
  const pending = page.getByCss("[data-pending]");
  await vi.waitFor(() => expect(pending.length).toBe(0), { interval: 10 });
  // The content has no minimum duration of its own.
  expect(Date.now() - loadTime).toBeLessThan(SKELETON_MIN_DURATION / 2);
});

test("stops the pulse when the content starts to show", async () => {
  const pulse = page.getByRole("figure", { name: "Pulse" });
  const getPulseCount = () =>
    pulse
      .element()
      .getAnimations({ subtree: true })
      .filter(
        (animation) =>
          animation instanceof CSSAnimation &&
          animation.animationName === "pulse",
      ).length;
  await expect.poll(getPulseCount).toBe(1);
  await loading.click();
  await vi.advanceTimersByTimeAsync(SKELETON_MIN_DURATION);
  const title = pulse.getByText("Late Night Drive");
  await vi.waitFor(() => expect(title.element()).toBeVisible(), {
    interval: 10,
  });
  // A pulse here would fade the newly revealed content.
  expect(getPulseCount()).toBe(0);
});

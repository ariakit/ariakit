import { onTestFinished, vi } from "vitest";

/**
 * Holds the clock that a hovercard uses for its show and hide timeouts, and to
 * tell a stop from a slow move, until the test ends. On a busy machine, a
 * pointer or key command can take longer than those timeouts. Call it once the
 * hovercard is open, and cross a timeout with `vi.advanceTimersByTimeAsync()`.
 */
export function holdHoverClock() {
  vi.useFakeTimers({ toFake: ["performance", "setTimeout", "clearTimeout"] });
  // Vitest advances fake timers with this function, in real time, while a
  // pointer command runs or an assertion retries. Tests use the async one.
  const advance = vi.spyOn(vi, "advanceTimersByTime").mockReturnValue(vi);
  onTestFinished(() => {
    advance.mockRestore();
    vi.useRealTimers();
  });
}

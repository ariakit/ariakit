import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";

// Reproduces https://github.com/ariakit/ariakit/issues/6309
test("auto-save completes while the tab is hidden", async () => {
  const status = page.getByRole("status");
  await expect.element(status).toHaveTextContent("Idle");

  // Browsers pause animation frames in a hidden tab. Playwright keeps its pages
  // visible, so pause frames here and leave the real timers running.
  using _hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  using _frames = vi.spyOn(window, "requestAnimationFrame").mockReturnValue(0);
  document.dispatchEvent(new Event("visibilitychange"));

  await expect.element(status).toHaveTextContent("Saved");
});

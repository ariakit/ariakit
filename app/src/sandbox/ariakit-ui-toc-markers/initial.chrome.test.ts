import { beforeAll, expect, test } from "vitest";
import { page } from "vitest/browser";

const runs: string[] = [];

// The transition can finish before the first assertion. Listen before mount.
beforeAll(() => {
  const record = (event: TransitionEvent) => {
    if (!(event.target instanceof HTMLElement)) return;
    if (event.target.matches(".ui-toc-link-bar")) runs.push(event.propertyName);
  };
  document.addEventListener("transitionrun", record, true);
  return () => document.removeEventListener("transitionrun", record, true);
});

// A Strict Mode remount starts a second transition from the previous range.
test(
  "grows the first range from its start",
  { meta: { strictMode: false } },
  async () => {
    const bar = page
      .getByRole("navigation", { name: "Dot steps" })
      .getByRole("link", { name: "Install" })
      .getByCss(".ui-toc-link-bar");
    await expect
      .element(bar)
      .toHaveAttribute("style", expect.stringContaining("--nav-bar-top"));
    // The end of the range leaves its start, which stays in place.
    await expect.poll(() => runs).toContain("--nav-bar-end");
    expect(runs).not.toContain("--nav-bar-start");
  },
);

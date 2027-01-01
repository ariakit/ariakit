import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  expectFocusVisible,
  getBox,
  tabTo,
} from "#app/test-utils/browser/ariakit-ui.ts";
import {
  trackFirstFrameProgress,
  trackOpeningFocusMotion,
} from "#app/test-utils/browser/popover.ts";

// Ariakit hides a closed popover when its exit transitions end. A display
// transition kept it on the page, invisible, for another closing duration, and
// Chrome restyled the elements in it, because it makes an element inert while
// it transitions to display: none.
test("takes a closed popover off the page when Ariakit hides it", async () => {
  const box = page.getByRole("article", { name: "Brand callout" });
  const popover = box.getByRole("dialog", { name: "New: saved views" });
  await expect.element(popover).toBeVisible();
  // Reads the display when the hidden attribute arrives, at the end of the exit
  // transition, before a display transition could end.
  const element = popover.element();
  const displayWhenHidden = new Promise<string>((resolve) => {
    const observer = new MutationObserver(() => {
      if (!element.hasAttribute("hidden")) return;
      observer.disconnect();
      resolve(getComputedStyle(element).display);
    });
    observer.observe(element, { attributeFilter: ["hidden"] });
  });
  await box.getByRole("button", { name: "Got it" }).click();
  expect(await displayWhenHidden).toBe("none");
});

// The popover scales in from slightly smaller at its anchor. With an overshoot,
// it went past its size and back after it looked open, which moved the focus
// ring of the button by most of a pixel.
test("keeps the focused button still once the popover is opaque", async () => {
  // The keyboard opens it, so the focused button shows its focus ring.
  await tabTo(page.getByRole("button", { name: "Event details" }));
  const popover = page.getByRole("dialog", { name: "Design review" });
  let driftAfterOpaque = Number.NaN;
  // A busy runner can draw no frame while the popover fades in, so no sample
  // covers the opening. Escape then closes it, and it opens again.
  await expect
    .poll(
      async () => {
        if (popover.query()) {
          await userEvent.keyboard("{Escape}");
          await expect.element(popover).not.toBeInTheDocument();
        }
        const [motion] = await Promise.all([
          trackOpeningFocusMotion(),
          userEvent.keyboard("{Enter}"),
          expectFocusVisible(popover.getByRole("button", { name: "Close" })),
        ]);
        driftAfterOpaque = motion.driftAfterOpaque;
        return motion.faded;
      },
      { timeout: 5000 },
    )
    .toBe(true);
  expect(driftAfterOpaque).toBeLessThan(0.25);
});

// With a slow start, the popover still looked open for the first frames after
// the key, so closing felt late.
test("starts to close fast", async () => {
  await page.getByRole("button", { name: "Event details" }).click();
  const popover = page.getByRole("dialog", { name: "Design review" });
  await expect.element(popover).toHaveAttribute("data-enter");
  await expect.poll(() => popover.element().getAnimations().length).toBe(0);
  const [progress] = await Promise.all([
    trackFirstFrameProgress(),
    userEvent.keyboard("{Escape}"),
  ]);
  expect(progress).toBeGreaterThan(0.15);
});

// The popover reaches past the button by its own padding. The button has no
// border, so the heading starts right at its edge.
test("lines up the content of an aligned popover with its button", async () => {
  const button = page.getByRole("button", { name: "Travel dates" });
  await button.click();
  const heading = page.getByRole("heading", { name: "June 12 to 19" });
  await expect.element(heading).toBeVisible();
  await expect
    .poll(() => Math.abs(getBox(heading).x - getBox(button).x))
    .toBeLessThan(0.6);
  const popover = page.getByRole("dialog", { name: "June 12 to 19" });
  expect(getBox(popover).x).toBeLessThan(getBox(button).x - 10);
});

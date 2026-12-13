import {
  capturePage,
  expectFocusVisible,
  forEachColorScheme,
  getCapture,
  OVERLAY_CLIP_MARGIN,
  tabTo,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";
import { trackOpeningFocusMotion } from "#app/test-utils/popover.ts";

withCaptures(import.meta.dirname, async ({ query, test }) => {
  test("page @visual", async ({ page, visual }) => {
    await forEachColorScheme(page, (colorScheme) =>
      capturePage({
        page,
        visual,
        colorScheme,
        item: "ariakit-ui-popover/page",
      }),
    );
  });

  test("floats the live popover away from its disclosure @visual", async ({
    page,
    q,
    visual,
  }) => {
    await forEachColorScheme(page, async (colorScheme) => {
      await q.button("Event details").click();
      const popover = q.dialog("Design review");
      await test.expect(popover).toBeVisible();
      await visual(
        getCapture(popover, colorScheme, {
          item: "ariakit-ui-popover/live-popover",
          clipMargin: OVERLAY_CLIP_MARGIN,
        }),
      );
    });
  });

  // Ariakit hides a closed popover when its exit transitions end. A display
  // transition kept it on the page, invisible, for another closing duration,
  // and Chrome restyled the elements in it, because it makes an element inert
  // while it transitions to display: none.
  test("takes a closed popover off the page when Ariakit hides it", async ({
    q,
  }) => {
    const box = query(q.article("Brand callout"));
    const popover = box.dialog("New: saved views");
    await test.expect(popover).toBeVisible();
    // Reads the display when the hidden attribute arrives, at the end of the
    // exit transition, before a display transition could end.
    const displayWhenHidden = popover.evaluate(
      (element) =>
        new Promise<string>((resolve) => {
          const observer = new MutationObserver(() => {
            if (!element.hasAttribute("hidden")) return;
            observer.disconnect();
            resolve(getComputedStyle(element).display);
          });
          observer.observe(element, { attributeFilter: ["hidden"] });
        }),
    );
    await box.button("Got it").click();
    test.expect(await displayWhenHidden).toBe("none");
  });

  // The popover scales in from slightly smaller at its anchor. With an
  // overshoot, it went past its size and back after it looked open, which moved
  // the focus ring of the button by most of a pixel.
  test("keeps the focused button still once the popover is opaque", async ({
    page,
    q,
  }) => {
    // The keyboard opens it, so the focused button shows its focus ring.
    await tabTo(page, q.button("Event details"));
    const motion = trackOpeningFocusMotion(page);
    await page.keyboard.press("Enter");
    const popover = q.dialog("Design review");
    await expectFocusVisible(query(popover).button("Close"));
    const { faded, driftAfterOpaque } = await motion;
    test.expect(faded).toBe(true);
    test.expect(driftAfterOpaque).toBeLessThan(0.25);
  });
});

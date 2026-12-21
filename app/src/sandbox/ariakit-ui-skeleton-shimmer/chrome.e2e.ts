import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // https://github.com/ariakit/ariakit/issues/8015
  test("runs the shimmer without main-thread style work", async ({ page }) => {
    const people = page.getByRole("region", { name: "People", exact: true });
    // The session is ready before the reload, so the placeholders stay for the
    // whole measurement window.
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Performance.enable");
    const getRecalcStyleCount = async () => {
      const { metrics } = await cdp.send("Performance.getMetrics");
      const metric = metrics.find(({ name }) => name === "RecalcStyleCount");
      return metric?.value ?? 0;
    };

    await test
      .expect(page.getByText("Person 1", { exact: true }))
      .toBeVisible();
    // Hold the simulated request open throughout the measurement.
    // https://github.com/ariakit/ariakit/issues/8022
    await page
      .getByRole("checkbox", { name: "Keep loading", exact: true })
      .check();
    await page.getByRole("button", { name: "Reload", exact: true }).click();
    await test.expect(people).toHaveAttribute("aria-busy", "true");
    await test.expect
      .poll(() =>
        page.evaluate(() =>
          document
            .getAnimations()
            .some(
              (animation) =>
                animation instanceof CSSAnimation &&
                animation.animationName === "ui-skeleton-shimmer",
            ),
        ),
      )
      .toBe(true);
    // The fade-in transitions update styles on the main thread, so the
    // measurement starts after they end.
    await test.expect
      .poll(() =>
        page.evaluate(() =>
          document
            .getAnimations()
            .some((animation) => animation instanceof CSSTransition),
        ),
      )
      .toBe(false);

    const countBefore = await getRecalcStyleCount();
    // No page state tracks animation frames. A shimmer that runs on the main
    // thread recalculates styles on every frame, about 30 times in this window.
    await page.waitForTimeout(500);
    const countAfter = await getRecalcStyleCount();

    // The placeholders were still shown for the whole window.
    await test.expect(people).toHaveAttribute("aria-busy", "true");
    test.expect(countAfter - countBefore).toBeLessThan(5);
  });
});

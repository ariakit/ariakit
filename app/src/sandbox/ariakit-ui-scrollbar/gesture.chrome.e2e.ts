import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // The browser gives a whole gesture, such as a swipe, to what its first event
  // scrolls. The scrollbar can't take it back, so it must not scroll too.
  test("leaves a gesture that scrolls the page to the page", async ({
    page,
  }) => {
    const area = page.getByRole("group", { name: "Overlay", exact: true });
    await area.hover();
    const thumb = area
      .locator("xpath=..")
      .locator(".ui-scroller-thumb--vertical");
    const { top, height } = await area.evaluate((node) => {
      node.scrollTo(0, node.scrollHeight);
      // At its end, a list can load more items during the gesture.
      const content = node.firstElementChild;
      const rows = Array.from(content?.children ?? []);
      const loadMore = () =>
        content?.append(...rows.map((row) => row.cloneNode(true)));
      window.addEventListener("scroll", loadMore, { once: true });
      return { top: node.scrollTop, height: node.scrollHeight };
    });
    await thumb.hover();
    const box = await thumb.boundingBox();
    if (!box) throw new Error("The scrollbar is not visible");
    const pageStart = await page.evaluate(() => window.scrollY);
    const session = await page.context().newCDPSession(page);
    await session.send("Input.synthesizeScrollGesture", {
      x: box.x + box.width / 2,
      y: box.y + box.height / 2,
      yDistance: -100,
      speed: 400,
      gestureSourceType: "mouse",
    });
    await test.expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(pageStart);
    // It has more items now, and stays in its place.
    test
      .expect(await area.evaluate((node) => node.scrollHeight))
      .toBeGreaterThan(height);
    await test.expect(area).toHaveJSProperty("scrollTop", top);
  });
});

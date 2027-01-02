import { test as base } from "#app/test-utils/fixtures.ts";
import { withFramework } from "#app/test-utils/preview.ts";
import { scrollbarsTakeRoom } from "#app/test-utils/style.ts";

// Headless Chrome hides every scrollbar without this.
base.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

withFramework(import.meta.dirname, async ({ test }) => {
  test("shows the scrollbar of the design below a trail that scrolls", async ({
    page,
  }) => {
    const trail = page.getByRole("navigation", { name: "Breadcrumb" });
    await test.expect(trail).toBeVisible();
    const measure = () =>
      trail.evaluate((element) => {
        if (!(element instanceof HTMLElement)) throw new Error("Not an HTML");
        return {
          bar: element.offsetHeight - element.clientHeight,
          scrolls: element.scrollWidth > element.clientWidth,
        };
      });
    // A pill of 6px with a gap of 2px on each side. The bar of the system has
    // another size. On a system whose scrollbars take no room, such as macOS
    // with a trackpad, this one takes none either.
    const bar = (await scrollbarsTakeRoom(page)) ? 10 : 0;
    await test.expect.poll(measure).toEqual({ bar, scrolls: true });
    // The trail has the room that it needs, so the bar leaves.
    await trail.evaluate((element) => {
      const { parentElement } = element;
      if (parentElement) parentElement.style.width = "60rem";
    });
    await test.expect.poll(measure).toEqual({ bar: 0, scrolls: false });
  });
});

import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // A finger can't grab the pill, and the bar of the system takes no room.
  test("keeps the scrollbar of the system over the content", async ({
    page,
  }) => {
    const area = page.getByRole("group", { name: "Overlay", exact: true });
    await area.tap();
    await test.expect(area).toHaveCSS("scrollbar-width", "auto");
    const thumb = area.locator("xpath=..").locator(".ui-scroller-thumb");
    await test.expect(thumb.first()).toBeHidden();
  });
});

import { withFramework } from "#app/test-utils/preview.ts";

const red = "rgb(220, 38, 38)";

withFramework(import.meta.dirname, async ({ test }) => {
  // https://github.com/ariakit/ariakit/issues/8659
  test("closing the dialog keeps body styles set while it was open", async ({
    page,
    q,
  }) => {
    const body = page.locator("body");
    const accentPreview = q.text("Accent preview");
    await q.button("Open settings").click();
    await test.expect(q.dialog("Settings")).toBeVisible();
    // The fullscreen preview doesn't overflow, so the scroll lock hides the
    // body overflow instead of reserving a scrollbar gutter on the html
    // element.
    await test.expect(body).toHaveCSS("overflow-y", "hidden");
    await q.button("Use red accent").click();
    await test.expect(accentPreview).toHaveCSS("color", red);
    await q.button("Close").click();
    await test.expect(q.dialog("Settings")).toBeHidden();
    // The lock restores all body properties it set in one step, so the visible
    // overflow shows that the restore already ran.
    await test.expect(body).toHaveCSS("overflow-y", "visible");
    await test.expect(accentPreview).toHaveCSS("color", red);
  });
});

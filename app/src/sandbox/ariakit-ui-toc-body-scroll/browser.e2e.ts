import {
  flushFrames,
  gotoAndHydrate,
  withFramework,
} from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("marks the section of the hash on load until the body scrolls", async ({
    page,
  }) => {
    // Leaving the page first makes the hash a new load, not a scroll.
    const url = page.url();
    await page.goto("about:blank");
    await gotoAndHydrate(page, `${url}#notes`);
    const nav = page.getByRole("navigation", { name: "On this page" });
    const notes = nav.getByRole("link", { name: "Notes" });
    const credits = nav.getByRole("link", { name: "Credits" });
    // The body can't scroll this heading to the top, and the last heading is
    // also above the activation line there.
    await test.expect(notes).toHaveAttribute("aria-current", "location");
    await test.expect(credits).not.toHaveAttribute("aria-current");
    const scrollTo = (top: number) => {
      return page.evaluate((top) => document.body.scrollTo(0, top), top);
    };
    await scrollTo(0);
    await test.expect(notes).not.toHaveAttribute("aria-current");
    // The hash stays the same, but the person scrolled to the end.
    await scrollTo(100_000);
    await test.expect(credits).toHaveAttribute("aria-current", "location");
    test.expect(new URL(page.url()).hash).toBe("#notes");
  });

  test("keeps the current link when a link opens another window", async ({
    page,
  }) => {
    const nav = page.getByRole("navigation", { name: "On this page" });
    const notes = nav.getByRole("link", { name: "Notes" });
    const credits = nav.getByRole("link", { name: "Credits" });
    await page.evaluate(() => document.body.scrollTo(0, 100_000));
    await test.expect(credits).toHaveAttribute("aria-current", "location");
    await notes.evaluate((link) => link.setAttribute("target", "_blank"));
    const popup = page.waitForEvent("popup");
    await notes.click();
    await test.expect(await popup).toHaveURL(/#notes$/);
    // The click updates the current link in the next frame.
    await flushFrames(page, 4);
    await test.expect(credits).toHaveAttribute("aria-current", "location");
  });
});

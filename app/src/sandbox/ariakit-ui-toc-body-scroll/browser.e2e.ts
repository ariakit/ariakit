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
    // A link that this page follows updates the current link in the next frame.
    await flushFrames(page, 4);
    await test.expect(credits).toHaveAttribute("aria-current", "location");
  });

  // WebKit sends no navigation events in the frame of a Vitest test.
  test("marks a link that a client router follows later", async ({ page }) => {
    const nav = page.getByRole("navigation", { name: "On this page" });
    const notes = nav.getByRole("link", { name: "Notes" });
    const credits = nav.getByRole("link", { name: "Credits" });
    await page.evaluate(() => document.body.scrollTo(0, 100_000));
    await test.expect(credits).toHaveAttribute("aria-current", "location");
    await notes.evaluate((link) => {
      // The router cancels the click, and pushes the URL when it is ready. The
      // body is already where the link leads, so nothing scrolls.
      link.addEventListener("click", (event) => {
        event.preventDefault();
        setTimeout(() => history.pushState(null, "", "#notes"), 200);
      });
    });
    await notes.click();
    await test.expect(page).toHaveURL(/#notes$/);
    await test.expect(notes).toHaveAttribute("aria-current", "location");
  });

  test("keeps the current link when a dialog opens and closes with Back", async ({
    page,
  }) => {
    const nav = page.getByRole("navigation", { name: "On this page" });
    const notes = nav.getByRole("link", { name: "Notes" });
    const credits = nav.getByRole("link", { name: "Credits" });
    await notes.click();
    await test.expect(notes).toHaveAttribute("aria-current", "location");
    await page.evaluate(() => document.body.scrollTo(0, 0));
    await test.expect(notes).not.toHaveAttribute("aria-current");
    await page.evaluate(() => document.body.scrollTo(0, 100_000));
    await test.expect(credits).toHaveAttribute("aria-current", "location");
    // The dialog pushes an entry with the old hash. Each navigation updates the
    // current link in the next frame.
    await page.evaluate(() => history.pushState({ dialog: true }, ""));
    await flushFrames(page, 4);
    await test.expect(credits).toHaveAttribute("aria-current", "location");
    await page.goBack();
    test.expect(new URL(page.url()).hash).toBe("#notes");
    await flushFrames(page, 4);
    await test.expect(credits).toHaveAttribute("aria-current", "location");
    // A link to the hash that the URL already has still counts.
    await notes.click();
    await test.expect(notes).toHaveAttribute("aria-current", "location");
  });

  test("follows the scroll after Back closes a dialog with its own path", async ({
    page,
  }) => {
    const nav = page.getByRole("navigation", { name: "On this page" });
    const notes = nav.getByRole("link", { name: "Notes" });
    const credits = nav.getByRole("link", { name: "Credits" });
    await notes.click();
    await test.expect(notes).toHaveAttribute("aria-current", "location");
    await page.evaluate(() => document.body.scrollTo(0, 0));
    await test.expect(notes).not.toHaveAttribute("aria-current");
    // The page stays under the dialog, which can resize it by hiding its
    // scrollbar. Both update the current link in the next frame.
    await page.evaluate(() => {
      history.pushState(null, "", "/dialog");
      window.dispatchEvent(new Event("resize"));
    });
    await flushFrames(page, 4);
    await page.goBack();
    test.expect(new URL(page.url()).hash).toBe("#notes");
    await flushFrames(page, 4);
    // No state tells when the hash runs out of time to bring its heading into
    // place, two seconds after Back.
    await page.waitForTimeout(2000);
    await page.evaluate(() => document.body.scrollTo(0, 0));
    await test.expect(notes).not.toHaveAttribute("aria-current");
    await page.evaluate(() => document.body.scrollTo(0, 100_000));
    await test.expect(credits).toHaveAttribute("aria-current", "location");
    await flushFrames(page, 4);
    await test.expect(credits).toHaveAttribute("aria-current", "location");
  });
});

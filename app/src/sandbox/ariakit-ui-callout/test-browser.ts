import {
  capturePage,
  expectMedia,
  forEachColorScheme,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";
import { getTextContrast } from "#app/test-utils/contrast.ts";

withCaptures(import.meta.dirname, async ({ query, test }) => {
  test("scrolls a long line of code inside a narrow callout", async ({ q }) => {
    const box = query(q.article("Long code line"));
    const note = box.note();
    const code = box.region("Install command");
    const column = await note.locator("..").boundingBox();
    const noteBox = await note.boundingBox();
    test.expect(noteBox?.width).toBe(column?.width);
    const overflow = await code.evaluate(
      (element) => element.scrollWidth - element.clientWidth,
    );
    test.expect(overflow).toBeGreaterThan(0);
  });

  // WCAG 1.4.3 asks for 4.5:1 for normal text. The tint colors the title, and
  // the plain body text keeps the color of the text around the callout.
  test("keeps the title and the body readable on each type", async ({
    page,
    q,
  }) => {
    const notes = await query(q.article("Types")).note().all();
    test.expect(notes).toHaveLength(5);
    for (const colorScheme of ["light", "dark"] as const) {
      for (const contrast of ["no-preference", "more"] as const) {
        // The colors come from media queries, so they follow the emulated media
        // without a reload.
        await page.emulateMedia({ colorScheme, contrast });
        await expectMedia(page, `(prefers-color-scheme: ${colorScheme})`);
        await expectMedia(page, `(prefers-contrast: ${contrast})`);
        for (const note of notes) {
          const [title, body] = await note.locator("p").all();
          if (!title) throw new Error("Missing title");
          if (!body) throw new Error("Missing body");
          const label = `${await title.textContent()} ${colorScheme} ${contrast}`;
          const titleContrast = await getTextContrast(title, note);
          const bodyContrast = await getTextContrast(body, note);
          test.expect(titleContrast, label).toBeGreaterThanOrEqual(4.5);
          test.expect(bodyContrast, label).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  test("page @visual", async ({ page, visual }) => {
    await forEachColorScheme(page, (colorScheme) =>
      capturePage({
        page,
        visual,
        colorScheme,
        item: "ariakit-ui-callout/page",
      }),
    );
  });
});

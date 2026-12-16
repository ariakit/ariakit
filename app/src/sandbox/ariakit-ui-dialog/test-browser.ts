import {
  capturePage,
  forEachColorScheme,
  getViewportCapture,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";
import {
  captureOpeningEnd,
  trackOpeningFocusMotion,
} from "#app/test-utils/popover.ts";

withCaptures(import.meta.dirname, async ({ query, test }) => {
  const dialogs = [
    {
      key: "success",
      box: "Default",
      disclosure: "View receipt",
      name: "Success",
    },
    {
      key: "release-notes",
      box: "Scroll body with header and footer",
      disclosure: "Release notes",
      name: "Release notes",
    },
    {
      key: "upgrade",
      box: "Brand surface",
      disclosure: "Upgrade",
      name: "Upgrade to Pro",
    },
  ];

  test("page @visual", async ({ page, visual }) => {
    await forEachColorScheme(page, (colorScheme) =>
      capturePage({
        page,
        visual,
        colorScheme,
        item: "ariakit-ui-dialog/page",
      }),
    );
  });

  // A dialog covers the viewport with its backdrop, which washes the page
  // behind it, so these capture the viewport.
  for (const { key, box, disclosure, name } of dialogs) {
    test(`opens the ${name} dialog @visual`, async ({ page, q, visual }) => {
      await forEachColorScheme(page, async (colorScheme) => {
        await query(q.article(box)).button(disclosure).click();
        await test.expect(q.dialog(name)).toBeVisible();
        await visual(
          getViewportCapture(
            page,
            colorScheme,
            `ariakit-ui-dialog/${key}-open`,
          ),
        );
      });
    });
  }

  test("opens a nested dialog over the dialog that opened it @visual", async ({
    page,
    q,
    visual,
  }) => {
    await forEachColorScheme(page, async (colorScheme) => {
      await q.button("Project settings").click();
      await query(q.dialog("Project settings"))
        .button("Delete project")
        .click();
      await test.expect(q.dialog("Delete project?")).toBeVisible();
      await visual(
        getViewportCapture(
          page,
          colorScheme,
          "ariakit-ui-dialog/nested-dialog-open",
        ),
      );
    });
  });

  // The dialog scales in from slightly smaller. With an overshoot, it went past
  // its size and back after it looked open, which moved the focus ring of the
  // field by about a pixel.
  test("keeps the focused field still once the dialog is opaque", async ({
    page,
    q,
  }) => {
    const dialog = q.dialog("Rename project");
    let driftAfterOpaque = Number.NaN;
    // A busy runner can draw no frame while the dialog fades in, so no sample
    // covers the opening. Escape then closes it, and it opens again.
    await test
      .expect(async () => {
        if (await dialog.isVisible()) {
          await page.keyboard.press("Escape");
          await test.expect(dialog).toBeHidden();
        }
        const motion = trackOpeningFocusMotion(page);
        // An attempt can fail before it reads the motion, which then has no
        // reader. The read below still gets the error.
        motion.catch(() => {});
        await query(q.article("Form")).button("Rename project").click();
        await test.expect(query(dialog).textbox("Project name")).toBeFocused();
        const result = await motion;
        test.expect(result.faded).toBe(true);
        driftAfterOpaque = result.driftAfterOpaque;
      })
      .toPass();
    test.expect(driftAfterOpaque).toBeLessThan(0.25);
  });

  // A centered dialog can sit at a fraction of a pixel. The browser draws it on
  // a layer of its own while it opens, and if the layer went away when the
  // opening ended, the dialog would move to the nearest pixel, as Chrome does
  // on a 1x display.
  test("keeps the dialog in place when its opening ends", async ({
    page,
    q,
  }) => {
    const dialog = q.dialog("Rename project");
    const field = query(dialog).textbox("Project name");
    // Each pixel of window height moves the centered dialog by half a pixel, so
    // two heights put it at both fractions of a pixel that its height allows.
    for (const height of [800, 801]) {
      await page.setViewportSize({ width: 1280, height });
      const { beforeEnd, afterEnd } = await captureOpeningEnd(page, field, () =>
        query(q.article("Form")).button("Rename project").click(),
      );
      test
        .expect(afterEnd.equals(beforeEnd), `window height ${height}px`)
        .toBe(true);
      await page.keyboard.press("Escape");
      await test.expect(dialog).toBeHidden();
    }
  });
});

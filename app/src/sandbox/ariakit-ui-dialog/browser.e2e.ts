import {
  capturePage,
  forEachColorScheme,
  getViewportCapture,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";
import { captureOpeningEnd } from "#app/test-utils/popover.ts";

withCaptures(import.meta.dirname, async ({ test }) => {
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
    test(`opens the ${name} dialog @visual`, async ({ page, visual }) => {
      await forEachColorScheme(page, async (colorScheme) => {
        await page
          .getByRole("article", { name: box, exact: true })
          .getByRole("button", { name: disclosure, exact: true })
          .click();
        await test
          .expect(page.getByRole("dialog", { name, exact: true }))
          .toBeVisible();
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
    visual,
  }) => {
    await forEachColorScheme(page, async (colorScheme) => {
      await page
        .getByRole("button", { name: "Project settings", exact: true })
        .click();
      await page
        .getByRole("dialog", { name: "Project settings", exact: true })
        .getByRole("button", { name: "Delete project", exact: true })
        .click();
      await test
        .expect(
          page.getByRole("dialog", { name: "Delete project?", exact: true }),
        )
        .toBeVisible();
      await visual(
        getViewportCapture(
          page,
          colorScheme,
          "ariakit-ui-dialog/nested-dialog-open",
        ),
      );
    });
  });

  // A centered dialog can sit at a fraction of a pixel. The browser draws it on
  // a layer of its own while it opens, and if the layer went away when the
  // opening ended, the dialog would move to the nearest pixel, as Chrome does
  // on a 1x display.
  test("keeps the dialog in place when its opening ends", async ({ page }) => {
    const dialog = page.getByRole("dialog", {
      name: "Rename project",
      exact: true,
    });
    const field = dialog.getByRole("textbox", {
      name: "Project name",
      exact: true,
    });
    // Each pixel of window height moves the centered dialog by half a pixel, so
    // two heights put it at both fractions of a pixel that its height allows.
    for (const height of [800, 801]) {
      await page.setViewportSize({ width: 1280, height });
      const { beforeEnd, afterEnd } = await captureOpeningEnd(page, field, () =>
        page
          .getByRole("article", { name: "Form", exact: true })
          .getByRole("button", { name: "Rename project", exact: true })
          .click(),
      );
      test
        .expect(afterEnd.equals(beforeEnd), `window height ${height}px`)
        .toBe(true);
      await page.keyboard.press("Escape");
      await test.expect(dialog).toBeHidden();
    }
  });
});

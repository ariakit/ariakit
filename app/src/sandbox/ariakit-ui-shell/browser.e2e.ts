import { expect } from "@playwright/test";
import {
  forEachColorScheme,
  getCapture,
  getViewportCapture,
} from "#app/test-utils/ariakit-ui.ts";
import { withDeferredVisualLoad } from "#app/test-utils/preview.ts";
import { selectScenario } from "./shell.e2e-helper.ts";

withDeferredVisualLoad(import.meta.dirname, async ({ test }) => {
  test.describe("captures", () => {
    test.describe.configure({ timeout: 120_000 });
    test.use({
      visual: async ({ page, visual }, use) => {
        await use(async (options) => {
          // Setup clicks can leave hover styles in these layout captures. Keep
          // the pointer outside the page, including when the viewport changes.
          // https://github.com/ariakit/ariakit/pull/7529
          await page.mouse.move(-1, -1);
          await visual(options);
        });
      },
    });

    for (const scenario of ["docs", "dashboard"]) {
      // https://github.com/ariakit/ariakit/issues/7532
      test(`${scenario} at wide and narrow widths @visual`, async ({
        page,
        visual,
      }) => {
        await forEachColorScheme(page, async (colorScheme) => {
          await selectScenario(page, scenario);
          await visual({
            ...getViewportCapture(
              page,
              colorScheme,
              `ariakit-ui-shell/${scenario}-responsive`,
            ),
            viewports: {
              wide: { width: 1440, height: 900 },
              narrow: { width: 560, height: 900 },
            },
          });
        });
      });
    }

    test("reading size at wide and narrow widths @visual", async ({
      page,
      visual,
    }) => {
      await forEachColorScheme(page, async (colorScheme) => {
        await selectScenario(page, "reading");
        await page
          .getByRole("combobox", { name: "Main size", exact: true })
          .selectOption("lg");
        await visual({
          ...getViewportCapture(
            page,
            colorScheme,
            "ariakit-ui-shell/reading-responsive",
          ),
          // The last nested shell ends below the first screen.
          fullPage: true,
          viewports: {
            wide: { width: 1440, height: 900 },
            narrow: { width: 560, height: 900 },
          },
        });
      });
    });

    // https://github.com/ariakit/ariakit/issues/7532
    test("flush band at the shell edge @visual", async ({ page, visual }) => {
      await forEachColorScheme(page, async (colorScheme) => {
        await selectScenario(page, "geometry");
        await page
          .getByRole("checkbox", { name: "Flush gutter", exact: true })
          .check();
        const frame = page.locator('[aria-label="Flush frame"]');
        await visual({
          ...getCapture(frame, colorScheme, {
            item: "ariakit-ui-shell/flush-band",
            fullPage: true,
          }),
          viewports: {
            wide: { width: 1440, height: 900 },
            narrow: { width: 560, height: 900 },
          },
        });
      });
    });

    test("docs site @visual", async ({ page, visual }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await forEachColorScheme(page, async (colorScheme) => {
        const toggle = page.getByRole("button", {
          name: "Toggle table of contents",
          exact: true,
        });
        await toggle.click();
        await expect(
          page.getByRole("navigation", { name: "On this page", exact: true }),
        ).toBeVisible();
        await visual(
          getViewportCapture(page, colorScheme, "ariakit-ui-shell/docs-site"),
        );
        await expect
          .poll(() => toggle.evaluate((node) => node.matches(":hover")))
          .toBe(false);
      });
    });

    test("sidebar combinations and right-to-left layout @visual", async ({
      page,
      visual,
    }) => {
      const viewport = { width: 1440, height: 900 };
      await page.setViewportSize(viewport);
      await forEachColorScheme(page, async (colorScheme) => {
        for (const direction of ["ltr", "rtl"]) {
          await page
            .getByRole("checkbox", { name: "Right to left", exact: true })
            .setChecked(direction === "rtl");
          for (const [state, sidebar] of [
            ["sidebar-closed", "Toggle sidebar"],
            ["toc-closed", "Toggle table of contents"],
            ["sidebar-open", "Toggle sidebar"],
            ["toc-open", "Toggle table of contents"],
          ] as const) {
            await page
              .getByRole("button", { name: sidebar, exact: true })
              .click();
            await visual({
              ...getViewportCapture(
                page,
                colorScheme,
                `ariakit-ui-shell/sidebar-combinations/${direction}-${state}`,
              ),
              viewports: { wide: viewport },
            });
          }
        }
      });
    });

    test("sticky sidebar above the footer @visual", async ({
      page,
      visual,
    }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await forEachColorScheme(page, async (colorScheme) => {
        await page.evaluate(() =>
          window.scrollTo(0, document.documentElement.scrollHeight),
        );
        await expect(page.getByRole("contentinfo")).toBeInViewport({
          ratio: 1,
        });
        await visual(
          getViewportCapture(
            page,
            colorScheme,
            "ariakit-ui-shell/sticky-sidebar-footer",
          ),
        );
      });
    });

    test("bar sizing at a narrow width @visual", async ({ page, visual }) => {
      const viewport = { width: 560, height: 400 };
      await page.setViewportSize(viewport);
      await forEachColorScheme(page, async (colorScheme) => {
        await selectScenario(page, "bar");
        for (const [key, sizing] of [
          ["shrink-sides", "Shrink the sides"],
          ["grow-center", "Grow the center"],
        ] as const) {
          await page.getByRole("radio", { name: sizing, exact: true }).check();
          await visual({
            ...getViewportCapture(
              page,
              colorScheme,
              `ariakit-ui-shell/bar-sizing/${key}`,
            ),
            viewports: { narrow: viewport },
          });
        }
        await selectScenario(page, "marketing");
        await visual({
          ...getViewportCapture(
            page,
            colorScheme,
            "ariakit-ui-shell/bar-sizing/stacked",
          ),
          viewports: { narrow: viewport },
        });
      });
    });

    test("content areas at a wide and a narrow width @visual", async ({
      page,
      visual,
    }) => {
      const viewports = {
        wide: { width: 1280, height: 400 },
        narrow: { width: 560, height: 400 },
      };
      await forEachColorScheme(page, async (colorScheme) => {
        await selectScenario(page, "areas");
        await visual({
          ...getViewportCapture(
            page,
            colorScheme,
            "ariakit-ui-shell/content-areas",
          ),
          viewports,
        });
      });
    });

    test("docs site scrolled under the blurred header @visual", async ({
      page,
      visual,
    }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await forEachColorScheme(page, async (colorScheme) => {
        await page.evaluate(() => window.scrollTo(0, 300));
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(300);
        await visual(
          getViewportCapture(
            page,
            colorScheme,
            "ariakit-ui-shell/docs-site-scrolled",
          ),
        );
      });
    });

    // "at wide and narrow widths" above already captures the dashboard. The
    // transparent scenario shows whether the header and footer of a transparent
    // sidebar paint over the gradient and the ring of the panel in main.
    const scenarios = ["chat", "marketing", "settings", "bar", "transparent"];
    for (const scenario of scenarios) {
      test(`${scenario} @visual`, async ({ page, visual }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await forEachColorScheme(page, async (colorScheme) => {
          await selectScenario(page, scenario);
          await expect(
            page.getByRole("combobox", { name: "Scenario", exact: true }),
          ).toHaveValue(scenario);
          await visual(
            getViewportCapture(
              page,
              colorScheme,
              `ariakit-ui-shell/${scenario}-default`,
            ),
          );
        });
      });
    }
  });
});

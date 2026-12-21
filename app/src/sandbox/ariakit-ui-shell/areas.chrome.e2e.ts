import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";
import { expectAligned, selectScenario } from "./shell.e2e-helper.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test.use({ viewport: { width: 1440, height: 900 } });

  // Chromium is the only desktop project that can emulate a safe area. The
  // preview page doesn't cover the safe area until it sets `viewport-fit`.
  for (const [left, right] of [
    [60, 0],
    [60, 20],
    [0, 60],
  ] as const) {
    for (const rtl of [false, true]) {
      test(`aligns areas with unequal safe areas of ${left}px and ${right}px in ${rtl ? "RTL" : "LTR"}`, async ({
        page,
      }) => {
        const session = await page.context().newCDPSession(page);
        await session.send("Emulation.setSafeAreaInsetsOverride", {
          insets: { top: 0, bottom: 0, left, right },
        });
        await page.evaluate(() => {
          document
            .querySelector('meta[name="viewport"]')
            ?.setAttribute("content", "width=device-width,viewport-fit=cover");
        });
        await selectScenario(page, "areas");
        await page
          .getByRole("checkbox", { name: "Right to left", exact: true })
          .setChecked(rtl);
        const header = page.locator(".ui-shell-header");
        await expect(header).toHaveCSS(
          "padding-left",
          `${Math.max(left, 11)}px`,
        );
        await expect(header).toHaveCSS(
          "padding-right",
          `${Math.max(right, 11)}px`,
        );
        await expectAligned(
          page.getByRole("group", { name: "Header area", exact: true }),
          page.getByRole("group", { name: "Body band", exact: true }),
        );
      });
    }
  }
});

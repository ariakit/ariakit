import { withFramework } from "#app/test-utils/preview.ts";
import { expectAligned, selectScenario } from "./shell.e2e-helper.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test.use({ viewport: { width: 1600, height: 900 } });

  // Chromium is the only desktop project that can emulate a safe area. The
  // preview page doesn't cover the safe area until it sets `viewport-fit`. The
  // left inset is wider than the 160px page space beside the 80rem box, and the
  // right one is empty, so the area moves if a side takes the wrong inset.
  for (const rtl of [false, true]) {
    test(`lines up an area in the inner header with a wide safe area in ${rtl ? "RTL" : "LTR"}`, async ({
      page,
    }) => {
      const session = await page.context().newCDPSession(page);
      await session.send("Emulation.setSafeAreaInsetsOverride", {
        insets: { top: 0, bottom: 0, left: 200, right: 0 },
      });
      await page.evaluate(() => {
        document
          .querySelector('meta[name="viewport"]')
          ?.setAttribute("content", "width=device-width,viewport-fit=cover");
      });
      await selectScenario(page, "page");
      await page
        .getByRole("checkbox", { name: "Right to left", exact: true })
        .setChecked(rtl);
      await page
        .getByRole("checkbox", { name: "Inner header", exact: true })
        .check();
      await expectAligned(
        page.getByRole("group", { name: "Inner header area", exact: true }),
        page.getByRole("group", { name: "Body column", exact: true }),
      );
    });
  }
});

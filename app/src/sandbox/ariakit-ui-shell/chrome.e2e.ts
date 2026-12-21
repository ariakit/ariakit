import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";
import { selectScenario } from "./shell.e2e-helper.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("keeps a footer navigation bar on the navigation edge above a bottom safe area", async ({
    page,
  }) => {
    await selectScenario(page, "bar");
    const nav = page.getByRole("navigation", {
      name: "Footer pages",
      exact: true,
    });
    const bar = nav
      .getByRole("link", { name: "Home", exact: true })
      .locator(".ui-bar");
    const session = await page.context().newCDPSession(page);
    // A larger safe area lets the row outgrow the footer's content box.
    for (const inset of [34, 10, 0]) {
      await session.send("Emulation.setSafeAreaInsetsOverride", {
        insets: { bottom: inset, bottomMax: inset },
      });
      await expect(page.locator(".ui-shell-footer")).toHaveCSS(
        "padding-bottom",
        `${inset}px`,
      );
      await expect
        .poll(async () => {
          const [box, bounds] = await Promise.all([
            bar.boundingBox(),
            nav.boundingBox(),
          ]);
          if (!box || !bounds) return null;
          return box.y + box.height - bounds.y - bounds.height;
        })
        .toBeCloseTo(0, 0);
    }
  });
});

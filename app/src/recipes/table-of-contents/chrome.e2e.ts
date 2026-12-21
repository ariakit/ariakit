import { isPreviewHydrated } from "#app/lib/preview-hydration.ts";
import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // A short viewport lets every heading but the last ones scroll up to the
  // activation line, so clicks don't end on a later section.
  test.use({ viewport: { width: 1280, height: 480 } });

  test("marks the section of the hash on load", async ({ page }) => {
    // A section far from the end, where the activation line hasn't slid down.
    // Leaving the page first makes the hash a new load, not a scroll.
    const url = page.url();
    await page.goto("about:blank");
    await page.goto(`${url}#installation`, { waitUntil: "load" });
    await page.waitForFunction(isPreviewHydrated);
    const nav = page.getByRole("navigation", {
      name: "On this page",
      exact: true,
    });
    await test
      .expect(nav.getByRole("link", { name: "Installation", exact: true }))
      .toHaveAttribute("aria-current", "location");
    await test
      .expect(nav.getByRole("link", { name: "Overview", exact: true }))
      .not.toHaveAttribute("aria-current");
  });
});

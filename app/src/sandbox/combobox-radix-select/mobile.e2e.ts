import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // https://github.com/ariakit/ariakit/issues/3274
  test("keeps the select open when the viewport resizes", async ({ page }) => {
    const select = page.getByRole("combobox", {
      name: "Language",
      exact: true,
    });
    const input = page.getByRole("combobox", {
      name: "Search languages",
      exact: true,
    });
    const dialog = page.getByRole("dialog", { name: "Languages", exact: true });

    await select.tap();
    await expect(dialog).toBeVisible();
    await expect(input).toBeFocused();

    const viewport = page.viewportSize();
    if (!viewport) throw new Error("Expected the page to have a viewport");

    await page.setViewportSize({
      width: viewport.width,
      height: viewport.height - 200,
    });
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => requestAnimationFrame(() => resolve())),
    );

    await expect(dialog).toBeVisible();
    await expect(dialog).toBeInViewport({ ratio: 1 });
    await expect(input).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
    await expect(select).toBeFocused();
  });
});

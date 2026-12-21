import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test.use({ viewport: { width: 1280, height: 800 } });

  // https://github.com/ariakit/ariakit/issues/7532
  test("renders closed from markup and opens with a plain attribute toggle", async ({
    page,
  }) => {
    const sidebar = page.locator("#sidebar");
    const toggle = page.getByRole("button", {
      name: "Toggle sidebar",
      exact: true,
    });
    await expect(page.locator("astro-island")).toHaveCount(0);
    await expect(
      page.getByRole("navigation", { name: "Documentation", exact: true }),
    ).toHaveCount(0);
    await expect(
      sidebar.getByRole("link", {
        name: "Sidebars",
        exact: true,
        includeHidden: true,
      }),
    ).toBeHidden();
    await expect(toggle).toHaveAttribute("aria-controls", "sidebar");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await toggle.click();
    await expect(
      sidebar.getByRole("link", { name: "Sidebars", exact: true }),
    ).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await toggle.click();
    await expect(
      sidebar.getByRole("link", {
        name: "Sidebars",
        exact: true,
        includeHidden: true,
      }),
    ).toBeHidden();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  // https://github.com/ariakit/ariakit/pull/7533#discussion_r4019526259
  test("restores the saved sidebar state without component JavaScript", async ({
    page,
  }) => {
    const toggle = page.getByRole("button", {
      name: "Toggle sidebar",
      exact: true,
    });
    const sidebar = page.locator("#sidebar");
    await toggle.click();
    await page.reload();
    await expect(sidebar).toBeVisible();
    await expect(sidebar).toHaveAttribute("data-open", "");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("astro-island")).toHaveCount(0);
    await toggle.click();
    await page.reload();
    await expect(sidebar).toBeHidden();
    await expect(sidebar).not.toHaveAttribute("data-open");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    // https://github.com/ariakit/ariakit/issues/7532
    test("keeps the static closed sidebar out of the accessibility tree and tab order", async ({
      page,
    }) => {
      await expect(page.locator("astro-island")).toHaveCount(0);
      await expect(
        page.getByRole("navigation", { name: "Documentation", exact: true }),
      ).toHaveCount(0);
      const sidebar = page.locator("#sidebar");
      await expect(sidebar).toBeHidden();
      await expect(page.locator(".ui-shell-sidebar")).toHaveCSS("width", "0px");
      await page
        .getByRole("button", { name: "Toggle sidebar", exact: true })
        .focus();
      await page.keyboard.press("Tab");
      expect(
        await sidebar.evaluate((node) => node.contains(document.activeElement)),
      ).toBe(false);
    });
  });
});

import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";
import { getSidebar } from "./shell.e2e-helper.ts";

// The persisted sidebar state must work before the page hydrates.
withFramework(import.meta.dirname, async ({ test }) => {
  test.use({ javaScriptEnabled: false });

  // https://github.com/ariakit/ariakit/issues/7532
  test("renders the persisted sidebar state without JavaScript", async ({
    page,
  }) => {
    const sidebar = getSidebar(page, "Documentation");
    await expect(sidebar).not.toHaveCSS("width", "0px");
    await expect(
      page.getByRole("navigation", { name: "Documentation", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "On this page", exact: true }),
    ).toBeHidden();
  });
});

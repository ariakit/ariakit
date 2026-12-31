import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // The first opens a new tab, and the second a new window.
  for (const modifier of ["ControlOrMeta", "Shift"] as const) {
    test(`keeps the search when a ${modifier} click opens the article elsewhere`, async ({
      page,
    }) => {
      const input = page.getByRole("combobox", { name: "How can we help?" });
      await input.fill("pass");
      const nextPage = page.context().waitForEvent("page");
      await page
        .getByRole("option", { name: "Reset your password" })
        .click({ modifiers: [modifier] });
      const newPage = await nextPage;
      await expect(
        newPage.getByRole("heading", { name: "Reset your password" }),
      ).toBeVisible();
      // This page stays as it was.
      await expect(
        page.getByRole("heading", { name: "Invite people to your team" }),
      ).toBeVisible();
      await expect(input).toHaveValue("pass");
    });
  }
});

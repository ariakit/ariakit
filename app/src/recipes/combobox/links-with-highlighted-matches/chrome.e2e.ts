import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("opens the article in a new tab with a modified click", async ({
    page,
  }) => {
    const input = page.getByRole("combobox", { name: "How can we help?" });
    await input.fill("pass");
    const newTab = page.context().waitForEvent("page");
    await page
      .getByRole("option", { name: "Reset your password" })
      .click({ modifiers: ["ControlOrMeta"] });
    const tab = await newTab;
    await expect(
      tab.getByRole("heading", { name: "Reset your password" }),
    ).toBeVisible();
    // This page stays as it was.
    await expect(
      page.getByRole("heading", { name: "Invite people to your team" }),
    ).toBeVisible();
    await expect(input).toHaveValue("pass");
  });
});

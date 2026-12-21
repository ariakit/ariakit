import type { BrowserContext, Page } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

async function openPopout(context: BrowserContext, page: Page) {
  const popupPromise = context.waitForEvent("page");
  await page
    .getByRole("button", { name: "Open popout window", exact: true })
    .click();
  const popup = await popupPromise;
  await popup.waitForLoadState();
  return popup;
}

withFramework(import.meta.dirname, async ({ test }) => {
  // https://github.com/ariakit/ariakit/issues/4904
  test("menu in popup window closes on Escape", async ({ context, page }) => {
    const popup = await openPopout(context, page);

    const menuButton = popup.getByRole("button", {
      name: "Actions",
      exact: true,
    });
    await menuButton.click();
    await test.expect(popup.getByRole("menu")).toBeVisible();

    await popup.keyboard.press("Escape");
    await test.expect(popup.getByRole("menu")).not.toBeVisible();
  });

  // https://github.com/ariakit/ariakit/issues/4904
  test("menu in popup window closes on click outside", async ({
    context,
    page,
  }) => {
    const popup = await openPopout(context, page);

    const menuButton = popup.getByRole("button", {
      name: "Actions",
      exact: true,
    });
    await menuButton.click();
    await test.expect(popup.getByRole("menu")).toBeVisible();

    // Click far below the menu and button so we're clearly outside both.
    await popup.locator("body").click({ position: { x: 10, y: 300 } });
    await test.expect(popup.getByRole("menu")).not.toBeVisible();
  });

  // https://github.com/ariakit/ariakit/issues/4904
  test("menu in popup window restores focus to trigger on close", async ({
    context,
    page,
  }) => {
    const popup = await openPopout(context, page);

    const menuButton = popup.getByRole("button", {
      name: "Actions",
      exact: true,
    });
    await menuButton.click();
    await test.expect(popup.getByRole("menu")).toBeVisible();

    await popup.getByRole("menuitem", { name: "Edit", exact: true }).click();
    await test.expect(popup.getByRole("menu")).not.toBeVisible();
    await test.expect(menuButton).toBeFocused();
  });

  test("dialog in popup window returns focus to the button that opened it", async ({
    context,
    page,
  }) => {
    const popup = await openPopout(context, page);

    const button = popup.getByRole("button", {
      name: "Open settings",
      exact: true,
    });
    // On the second open, the dialog knows the button that the first open
    // captured. It's in the popup window, so the portal still uses its
    // placeholder to find the document.
    for (let i = 0; i < 2; i++) {
      await button.click();
      await test
        .expect(popup.getByRole("dialog", { name: "Settings", exact: true }))
        .toBeVisible();

      await popup.keyboard.press("Escape");
      await test
        .expect(popup.getByRole("dialog", { name: "Settings", exact: true }))
        .not.toBeVisible();
      await test.expect(button).toBeFocused();
    }
  });
});

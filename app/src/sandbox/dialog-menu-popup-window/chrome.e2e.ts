import type { query as createQuery } from "@ariakit/test/playwright";
import type { BrowserContext } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

async function openPopout(
  context: BrowserContext,
  q: ReturnType<typeof createQuery>,
) {
  const popupPromise = context.waitForEvent("page");
  await q.button("Open popout window").click();
  const popup = await popupPromise;
  await popup.waitForLoadState();
  return popup;
}

withFramework(import.meta.dirname, async ({ test, query }) => {
  // https://github.com/ariakit/ariakit/issues/4904
  test("menu in popup window closes on Escape", async ({ context, q }) => {
    const popup = await openPopout(context, q);
    const pq = query(popup);
    const menuButton = pq.button("Actions");
    await menuButton.click();
    await test.expect(pq.menu()).toBeVisible();

    await popup.keyboard.press("Escape");
    await test.expect(pq.menu()).not.toBeVisible();
  });

  // https://github.com/ariakit/ariakit/issues/4904
  test("menu in popup window closes on click outside", async ({
    context,
    q,
  }) => {
    const popup = await openPopout(context, q);
    const pq = query(popup);
    const menuButton = pq.button("Actions");
    await menuButton.click();
    await test.expect(pq.menu()).toBeVisible();

    // Click far below the menu and button so we're clearly outside both.
    await popup.locator("body").click({ position: { x: 10, y: 300 } });
    await test.expect(pq.menu()).not.toBeVisible();
  });

  // https://github.com/ariakit/ariakit/issues/4904
  test("menu in popup window restores focus to trigger on close", async ({
    context,
    q,
  }) => {
    const popup = await openPopout(context, q);
    const pq = query(popup);
    const menuButton = pq.button("Actions");
    await menuButton.click();
    await test.expect(pq.menu()).toBeVisible();

    await pq.menuitem("Edit").click();
    await test.expect(pq.menu()).not.toBeVisible();
    await test.expect(menuButton).toBeFocused();
  });

  test("dialog in popup window returns focus to the button that opened it", async ({
    context,
    q,
  }) => {
    const popup = await openPopout(context, q);
    const pq = query(popup);
    const button = pq.button("Open settings");
    // On the second open, the dialog knows the button that the first open
    // captured. It's in the popup window, so the portal still uses its
    // placeholder to find the document.
    for (let i = 0; i < 2; i++) {
      await button.click();
      await test.expect(pq.dialog("Settings")).toBeVisible();

      await popup.keyboard.press("Escape");
      await test.expect(pq.dialog("Settings")).not.toBeVisible();
      await test.expect(button).toBeFocused();
    }
  });
});

import type { Locator, Page } from "@playwright/test";
import { flushFrames, withFramework } from "#app/test-utils/preview.ts";

const portalId = "portal/tooltip-repro";

async function getPortalState(page: Page) {
  return page.evaluate((id) => {
    const nodes = Array.from(document.querySelectorAll(`#${CSS.escape(id)}`));
    const node = nodes[0];
    const fullscreenElement = document.fullscreenElement;

    return {
      count: nodes.length,
      parentIsBody: node?.parentElement === document.body,
      parentIsFullscreen:
        !!fullscreenElement && node?.parentElement === fullscreenElement,
    };
  }, portalId);
}

function isPortalParentBody(tooltip: Locator) {
  return tooltip.evaluate((element) => {
    const portalNode = element.closest("[id^='portal/']");
    if (!portalNode) return false;
    return portalNode.parentElement === document.body;
  });
}

withFramework(import.meta.dirname, async ({ test }) => {
  test("keeps one portal container while moving in and out of fullscreen", async ({
    page,
  }) => {
    await test
      .expect(
        page.getByRole("status", { name: "Portal containers", exact: true }),
      )
      .toHaveText("Portal containers: 0");
    await page
      .getByRole("button", { name: "Unmount tooltip", exact: true })
      .click();
    await test
      .expect(
        page.getByRole("status", { name: "Portal containers", exact: true }),
      )
      .toHaveText("Portal containers: 0");

    await page
      .getByRole("button", { name: "Pin tooltip", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Enter fullscreen", exact: true })
      .click();
    await page.waitForFunction(() => document.fullscreenElement != null);
    await page
      .getByRole("button", { name: "Mount tooltip", exact: true })
      .click();
    await test
      .expect(
        page.getByRole("tooltip", { name: "Tooltip content", exact: true }),
      )
      .toBeVisible();

    await test.expect
      .poll(() => getPortalState(page))
      .toMatchObject({
        count: 1,
        parentIsFullscreen: true,
      });

    await page
      .getByRole("button", { name: "Exit fullscreen", exact: true })
      .click();
    await page.waitForFunction(() => document.fullscreenElement == null);

    await test.expect
      .poll(() => getPortalState(page))
      .toMatchObject({
        count: 1,
        parentIsBody: true,
      });

    await page
      .getByRole("button", { name: "Enter fullscreen", exact: true })
      .click();
    await page.waitForFunction(() => document.fullscreenElement != null);

    await test.expect
      .poll(() => getPortalState(page))
      .toMatchObject({
        count: 1,
        parentIsFullscreen: true,
      });

    await page
      .getByRole("button", { name: "Unmount tooltip", exact: true })
      .click();
    await test
      .expect(
        page.getByRole("status", { name: "Portal containers", exact: true }),
      )
      .toHaveText("Portal containers: 0");

    const state = await getPortalState(page);
    test.expect(state.count).toBe(0);
  });

  test("moves the portal to body when the fullscreen host is removed", async ({
    page,
  }) => {
    await test
      .expect(
        page.getByRole("status", { name: "Portal containers", exact: true }),
      )
      .toHaveText("Portal containers: 0");

    await page
      .getByRole("button", { name: "Pin tooltip", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Enter fullscreen", exact: true })
      .click();
    await page.waitForFunction(() => document.fullscreenElement != null);

    await test
      .expect(
        page.getByRole("tooltip", { name: "Tooltip content", exact: true }),
      )
      .toBeVisible();
    await test.expect
      .poll(() => getPortalState(page))
      .toMatchObject({
        count: 1,
        parentIsFullscreen: true,
      });

    await page
      .getByRole("button", { name: "Unmount fullscreen host", exact: true })
      .click();
    await page.waitForFunction(() => document.fullscreenElement == null);

    await test
      .expect(
        page.getByRole("tooltip", { name: "Tooltip content", exact: true }),
      )
      .toBeVisible();
    await test.expect
      .poll(() => getPortalState(page))
      .toMatchObject({
        count: 1,
        parentIsBody: true,
      });
  });

  // See https://github.com/ariakit/ariakit/issues/865
  test("tooltip renders inside fullscreen element and moves back to body after exiting", async ({
    page,
  }) => {
    await page
      .getByRole("button", { name: "Enter fullscreen", exact: true })
      .click();
    await page.waitForFunction(() => document.fullscreenElement != null);
    await page.getByRole("button", { name: "Hover me", exact: true }).hover();
    const fullscreenTooltip = page.getByRole("tooltip", {
      name: "Fullscreen tooltip",
      exact: true,
    });
    await test.expect(fullscreenTooltip).toBeVisible();
    const isInsideFullscreen = await fullscreenTooltip.evaluate((element) => {
      const fullscreenElement = document.fullscreenElement;
      if (!fullscreenElement) return false;
      return fullscreenElement.contains(element);
    });
    test.expect(isInsideFullscreen).toBe(true);

    await page
      .getByRole("button", { name: "Exit fullscreen", exact: true })
      .click();
    await page.waitForFunction(() => document.fullscreenElement == null);
    await page.getByRole("button", { name: "Hover me", exact: true }).hover();
    const tooltip = page.getByRole("tooltip", {
      name: "Fullscreen tooltip",
      exact: true,
    });
    await test.expect(tooltip).toBeVisible();

    test.expect(await isPortalParentBody(tooltip)).toBe(true);
  });

  // https://github.com/ariakit/ariakit/issues/7750
  test("keeps a portal element of the app and its nested portal in place across fullscreen changes", async ({
    page,
  }) => {
    const slot = page
      .getByRole("region", { name: "Portal leak repro", exact: true })
      .getByRole("group", { name: "Slot", exact: true });
    await test
      .expect(slot.getByText("Slot content", { exact: true }))
      .toBeVisible();
    await test
      .expect(slot.getByText("Nested content", { exact: true }))
      .toBeVisible();

    await page
      .getByRole("button", { name: "Pin tooltip", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Enter fullscreen", exact: true })
      .click();
    await page.waitForFunction(() => document.fullscreenElement != null);
    // The default portal node of the pinned tooltip moves on the same
    // fullscreenchange event that must not move the slot, so its new place
    // shows that the page handled the event.
    await test.expect
      .poll(() => getPortalState(page))
      .toMatchObject({
        count: 1,
        parentIsFullscreen: true,
      });
    // The fullscreen element is outside the slot, so the portal node nested in
    // the slot must not follow it.
    await test
      .expect(slot.getByText("Slot content", { exact: true }))
      .toBeVisible();
    await test
      .expect(slot.getByText("Nested content", { exact: true }))
      .toBeVisible();

    await page
      .getByRole("button", { name: "Exit fullscreen", exact: true })
      .click();
    await page.waitForFunction(() => document.fullscreenElement == null);
    await test.expect
      .poll(() => getPortalState(page))
      .toMatchObject({
        count: 1,
        parentIsBody: true,
      });

    await test
      .expect(slot.getByText("Slot content", { exact: true }))
      .toBeVisible();
    await test
      .expect(slot.getByText("Nested content", { exact: true }))
      .toBeVisible();
  });

  // https://github.com/ariakit/ariakit/issues/7758
  test("does not throw when an element inside a dialog enters fullscreen", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.getByRole("button", { name: "Open video", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Video", exact: true });
    await test.expect(dialog).toBeVisible();

    await page
      .getByRole("button", { name: "Player fullscreen", exact: true })
      .click();
    await page.waitForFunction(() => document.fullscreenElement != null);
    await test.expect(dialog).toBeVisible();

    // The click needs the player to be reachable while it is in fullscreen.
    await page
      .getByRole("button", { name: "Exit player fullscreen", exact: true })
      .click();
    await page.waitForFunction(() => document.fullscreenElement == null);
    // The browser dispatches the fullscreenchange event of the entry before the
    // exit button can be clicked, so the page already reported an error from
    // that event.
    test.expect(errors).toEqual([]);

    await page
      .getByRole("button", { name: "Close video", exact: true })
      .click();
    await test.expect(dialog).not.toBeVisible();
  });

  // https://github.com/ariakit/ariakit/issues/7763
  test("keeps the portal in body while the page is in fullscreen", async ({
    page,
  }) => {
    await page
      .getByRole("button", { name: "Pin tooltip", exact: true })
      .click();
    const tooltip = page.getByRole("tooltip", {
      name: "Tooltip content",
      exact: true,
    });
    await test.expect(tooltip).toBeVisible();
    await test.expect
      .poll(() => getPortalState(page))
      .toMatchObject({
        count: 1,
        parentIsBody: true,
      });

    await page
      .getByRole("button", { name: "Enter page fullscreen", exact: true })
      .click();
    await page.waitForFunction(() => document.fullscreenElement != null);
    // The portal node must keep its place, so no state shows that the page
    // handled the fullscreenchange event. The browser dispatches that event on
    // the rendering update after it sets the fullscreen element, so the frames
    // cross it.
    await flushFrames(page);
    test.expect(await getPortalState(page)).toMatchObject({
      count: 1,
      parentIsBody: true,
    });
    await test.expect(tooltip).toBeVisible();

    await page
      .getByRole("button", { name: "Exit fullscreen", exact: true })
      .click();
    await page.waitForFunction(() => document.fullscreenElement == null);
    // The same applies to the fullscreenchange event of the exit.
    await flushFrames(page);
    test.expect(await getPortalState(page)).toMatchObject({
      count: 1,
      parentIsBody: true,
    });
    await test.expect(tooltip).toBeVisible();
  });

  // https://github.com/ariakit/ariakit/issues/7763
  test("keeps a portal that mounts in page fullscreen in body", async ({
    page,
  }) => {
    await page
      .getByRole("button", { name: "Enter page fullscreen", exact: true })
      .click();
    await page.waitForFunction(() => document.fullscreenElement != null);
    await page
      .getByRole("button", { name: "Show second tooltip", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Second anchor", exact: true })
      .hover();
    const tooltip = page.getByRole("tooltip", {
      name: "Second tooltip",
      exact: true,
    });
    await test.expect(tooltip).toBeVisible();
    test.expect(await isPortalParentBody(tooltip)).toBe(true);

    await page
      .getByRole("button", { name: "Exit fullscreen", exact: true })
      .click();
    await page.waitForFunction(() => document.fullscreenElement == null);
    await page
      .getByRole("button", { name: "Second anchor", exact: true })
      .hover();
    await test.expect(tooltip).toBeVisible();
    test.expect(await isPortalParentBody(tooltip)).toBe(true);
  });

  // https://github.com/ariakit/ariakit/issues/7761
  test("keeps a popup of a fullscreen player inside a dialog reachable", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Open movie", exact: true }).click();
    const player = page.getByRole("group", {
      name: "Movie player",
      exact: true,
    });
    const playback = page.getByRole("status", {
      name: "Playback",
      exact: true,
    });

    await page
      .getByRole("button", { name: "Movie fullscreen", exact: true })
      .click();
    await page.waitForFunction(() => document.fullscreenElement != null);

    await page.getByRole("button", { name: "Quality", exact: true }).click();
    // The browser shows only the fullscreen player and its descendants.
    await test
      .expect(player.getByRole("dialog", { name: "Quality", exact: true }))
      .toBeVisible();
    // The click needs the popup to be reachable while the player is in
    // fullscreen.
    await page.getByRole("button", { name: "High", exact: true }).click();
    await test.expect(playback).toContainText("Quality: High");

    await page
      .getByRole("button", { name: "Exit movie fullscreen", exact: true })
      .click();
    await page.waitForFunction(() => document.fullscreenElement == null);

    await page.getByRole("button", { name: "Quality", exact: true }).click();
    await page.getByRole("button", { name: "Low", exact: true }).click();
    await test.expect(playback).toContainText("Quality: Low");
  });

  // https://github.com/ariakit/ariakit/issues/7761
  test("keeps a popup that mounts in a fullscreen player inside a dialog reachable", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Open movie", exact: true }).click();
    const player = page.getByRole("group", {
      name: "Movie player",
      exact: true,
    });
    const playback = page.getByRole("status", {
      name: "Playback",
      exact: true,
    });

    await page
      .getByRole("button", { name: "Movie fullscreen", exact: true })
      .click();
    await page.waitForFunction(() => document.fullscreenElement != null);

    await page.getByRole("button", { name: "Captions", exact: true }).click();
    // The browser shows only the fullscreen player and its descendants.
    await test
      .expect(player.getByRole("dialog", { name: "Captions", exact: true }))
      .toBeVisible();
    // The click needs the popup to be reachable while the player is in
    // fullscreen.
    await page.getByRole("button", { name: "English", exact: true }).click();
    await test.expect(playback).toContainText("Captions: English");

    await page
      .getByRole("button", { name: "Exit movie fullscreen", exact: true })
      .click();
    await page.waitForFunction(() => document.fullscreenElement == null);

    await page.getByRole("button", { name: "Captions", exact: true }).click();
    await page.getByRole("button", { name: "Spanish", exact: true }).click();
    await test.expect(playback).toContainText("Captions: Spanish");
  });

  // https://github.com/ariakit/ariakit/issues/7761
  test("moves the portal of a popup back to the dialog when the player exits fullscreen", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Open movie", exact: true }).click();
    const player = page.getByRole("group", {
      name: "Movie player",
      exact: true,
    });

    await page
      .getByRole("button", { name: "Movie fullscreen", exact: true })
      .click();
    await page.waitForFunction(() => document.fullscreenElement != null);
    await page.getByRole("button", { name: "Quality", exact: true }).click();
    await test
      .expect(player.getByRole("dialog", { name: "Quality", exact: true }))
      .toBeVisible();

    // The click outside the popup hides it.
    await page
      .getByRole("button", { name: "Exit movie fullscreen", exact: true })
      .click();
    await page.waitForFunction(() => document.fullscreenElement == null);

    await page.getByRole("button", { name: "Quality", exact: true }).click();
    await test
      .expect(page.getByRole("dialog", { name: "Quality", exact: true }))
      .toBeVisible();
    await test
      .expect(player.getByRole("dialog", { name: "Quality", exact: true }))
      .toHaveCount(0);
  });

  // https://github.com/ariakit/ariakit/issues/7761
  test("keeps the portal of a nested dialog in place when an element inside it enters fullscreen", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page
      .getByRole("button", { name: "Open library", exact: true })
      .click();
    await page
      .getByRole("dialog", { name: "Library", exact: true })
      .getByRole("button", { name: "Open movie", exact: true })
      .click();
    const player = page.getByRole("group", {
      name: "Movie player",
      exact: true,
    });
    const playback = page.getByRole("status", {
      name: "Playback",
      exact: true,
    });

    await page
      .getByRole("button", { name: "Movie fullscreen", exact: true })
      .click();
    await page.waitForFunction(() => document.fullscreenElement != null);

    // The popup follows the player, and the portal of the movie dialog, which
    // contains the player, doesn't.
    await page.getByRole("button", { name: "Quality", exact: true }).click();
    await test
      .expect(player.getByRole("dialog", { name: "Quality", exact: true }))
      .toBeVisible();
    await page.getByRole("button", { name: "High", exact: true }).click();
    await test.expect(playback).toContainText("Quality: High");

    await page
      .getByRole("button", { name: "Exit movie fullscreen", exact: true })
      .click();
    await page.waitForFunction(() => document.fullscreenElement == null);
    // The browser dispatches the fullscreenchange event of the entry before the
    // exit button can be clicked, so the page already reported an error from
    // that event.
    test.expect(errors).toEqual([]);

    await page
      .getByRole("button", { name: "Close movie", exact: true })
      .click();
    await test
      .expect(page.getByRole("dialog", { name: "Movie", exact: true }))
      .not.toBeVisible();
    await test
      .expect(page.getByRole("dialog", { name: "Library", exact: true }))
      .toBeVisible();
  });
});

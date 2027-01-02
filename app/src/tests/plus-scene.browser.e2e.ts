/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { expect as baseExpect } from "@playwright/test";
import type { Locator } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { routePhotos } from "#app/test-utils/photos.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";

// An app on the page works only after its scripts load, and the chat asks for
// them after the scroll to it. On a slow runner, that can take longer than the
// default 5 seconds, so a test may also take more than the default 30 seconds.
const expect = baseExpect.configure({ timeout: 20_000 });
test.describe.configure({ timeout: 60_000 });

test.beforeEach(({ page }) => routePhotos(page));

// Enter runs the active option. The first option becomes active a moment after
// the list changes, and in Firefox, a key press can come before that.
async function pressEnterOnOption(menu: Locator, option: Locator) {
  await expect(option).toHaveAttribute("data-active-item");
  await menu.press("Enter");
}

// The server sends the end of the scene, and the script takes it back to the
// place of the visitor. A slow page showed the end for a moment on the first
// scroll to it.
test("the chat on the page about Ariakit Plus shows its end only at the end", async ({
  page,
}) => {
  // The scroll plays the scene only in a window with room for all of it.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    const seen = new Set<string>();
    const read = () => {
      requestAnimationFrame(read);
      const scene = document.querySelector("[data-scene-content]");
      if (!scene) return;
      const { top, bottom } = scene.getBoundingClientRect();
      if (top > window.innerHeight || bottom < 0) return;
      if (Number(getComputedStyle(scene).opacity) < 0.05) return;
      seen.add(scene.textContent.includes("New chat") ? "start" : "later");
    };
    requestAnimationFrame(read);
    Object.assign(window, { seenScenes: seen });
  });
  await page.goto("/plus/");
  // The script of the scene starts before the scene is in view, so this scroll
  // must not wait for it.
  const scene = page.locator("[data-scene-content]");
  await scene.evaluate((element) => {
    const { top } = element.getBoundingClientRect();
    window.scrollBy({ top: top - 200, behavior: "instant" });
  });
  await expect(scene.getByText("New chat")).toBeVisible();
  const getSeen = () =>
    page.evaluate(() => {
      return "seenScenes" in window && [...(window.seenScenes as Set<string>)];
    });
  await expect.poll(getSeen).toEqual(["start"]);

  // The agent works as the visitor scrolls, and then the app works.
  await page.locator("[data-scene-track]").evaluate((element) => {
    element.scrollIntoView({ block: "end", behavior: "instant" });
  });
  const ready = scene.getByText("Ready", { exact: true });
  await expect(ready).toBeVisible();
  const menu = scene.getByRole("combobox", { name: "Commands for ORB-41" });
  await menu.fill("done");
  await pressEnterOnOption(
    menu,
    scene.getByRole("option", { name: "Move to Done" }),
  );
  await expect(menu).toHaveValue("");
  // The issue is urgent already.
  await menu.fill("urgent");
  await expect(scene.getByRole("option")).toHaveText(["Mark as urgent"]);
  await pressEnterOnOption(menu, scene.getByRole("option"));
  const issue = scene.getByRole("button", { name: /^ORB-41/ });
  await expect(issue).toContainText("Urgent");
  // While a column fades in, it is above its outline. After that, the outline
  // could catch the click, so the click has to wait for the end of all motion.
  await expect
    .poll(() =>
      scene.evaluate((element) => {
        return element.getAnimations({ subtree: true }).length;
      }),
    )
    .toBe(0);
  // The menu is for the issue that the visitor selects.
  await scene.getByRole("button", { name: /^ORB-38/ }).click();
  await expect(scene.getByRole("combobox")).toHaveAccessibleName(
    "Commands for ORB-38",
  );
});

test("the chat shows its end when the visitor asks for less motion", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/plus/");
  const scene = page.locator("[data-scene-content]");
  await scene.scrollIntoViewIfNeeded();
  await expect(scene.getByText("New chat")).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(scene.getByText("Ready", { exact: true })).toBeVisible();
});

test("an issue stays in view on a phone when it moves", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoAndSettle(page, "/plus/");
  const scene = page.locator("[data-scene-content]");
  await scene.scrollIntoViewIfNeeded();
  // The menu works once its island has no such attribute.
  await expect(
    page.locator("astro-island:not([ssr])").filter({ has: scene }),
  ).toHaveCount(1);
  const menu = scene.getByRole("combobox", { name: "Commands for ORB-41" });
  const issue = scene.getByRole("button", { name: /^ORB-41/ });
  for (const [command, option, column] of [
    ["progress", "Move to In progress", /^In progress/],
    ["done", "Move to Done", /^Done/],
    ["to do", "Move to To do", /^To do/],
  ] as const) {
    await menu.fill(command);
    await pressEnterOnOption(menu, scene.getByRole("option", { name: option }));
    // The parent of an issue is its column, and its text starts with its name.
    await expect(issue.locator("..")).toHaveText(column);
    await expect(issue).toBeVisible();
  }
});

test("a visitor who wants less motion gets the finished app at once", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await gotoAndSettle(page, "/plus/");
  const main = page.getByRole("main");
  await expect(main.getByText("Land and pick up the car")).toBeVisible();
  await main.getByRole("button", { name: "Fewer travelers" }).click();
  await expect(main.getByText("$930")).toBeVisible();
  const day = main.getByRole("radio", { name: "Sun 15" });
  await day.click();
  await expect(day).toBeChecked();
});

test("a visitor can use the app when the agents are done, or take it before", async ({
  page,
}) => {
  // The agents do not wait until the page settles.
  await page.goto("/plus/");
  const app = page.locator("[data-build]");
  // The parts that the agents did not build yet.
  const openParts = app.locator("[data-part-content][inert]");
  await expect(app).toHaveAttribute("data-build", "running");
  await expect(openParts).not.toHaveCount(0);
  // The agents build the last part after seven seconds.
  await expect(openParts).toHaveCount(0);
  await app.getByRole("button", { name: "Fewer travelers" }).click();
  await expect(app.getByText("$930")).toBeVisible();

  await page.reload();
  await expect(app).toHaveAttribute("data-build", "running");
  await app.click({ position: { x: 20, y: 20 } });
  // The agents fill the parts after seven seconds, also without the click.
  await expect(app).toHaveAttribute("data-build", "done", { timeout: 5000 });
  await expect(openParts).toHaveCount(0, { timeout: 500 });
});

import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import {
  COMBOBOX_GROUP_GUIDE,
  routeExampleModules,
  waitForFrameHydration,
  waitForShownFrame,
} from "./preview-cards.e2e-helper.ts";

test("preview cards reload the page in their frame", async ({ page }) => {
  await gotoAndSettle(page, COMBOBOX_GROUP_GUIDE);
  const iframe = page.locator('iframe[title="Combobox Group"]');
  const preview = await waitForFrameHydration(iframe);
  const combobox = preview.getByRole("combobox", {
    name: "Find records",
    exact: true,
  });
  await combobox.fill("annual");
  await preview.getByRole("option", { name: /annual_report\.pdf/ }).click();
  await expect(combobox).toHaveValue("annual_report.pdf");

  const card = page.getByRole("region", {
    name: "Combobox Group",
    exact: true,
  });
  await card
    .getByRole("button", { name: "Reload preview", exact: true })
    .click();
  // The locator follows the new document, which starts the example from its
  // initial state.
  await expect(combobox).toHaveValue("");
});

test("preview cards show an example that fails to hydrate", async ({
  page,
}) => {
  const routedFrames = await routeExampleModules(page, (route) =>
    route.abort(),
  );
  await page.goto(COMBOBOX_GROUP_GUIDE, { waitUntil: "commit" });
  const iframe = await waitForShownFrame(page, "Combobox Group");
  expect(routedFrames).toContain("/react/previews/combobox-group/");
  // The server-rendered combobox has no name until hydration labels it.
  const combobox = iframe.contentFrame().getByRole("combobox");
  await expect(combobox).toHaveAttribute("aria-expanded", "false");
});

test("preview cards show a static example that opens its popup", async ({
  page,
}) => {
  // No recipe has a static example that opens its popup, so the card frame
  // loads a static preview page that asks to open it. The page has no island to
  // hydrate.
  await page.route("**/react/previews/combobox-group/", async (route) => {
    const url = new URL(
      "/astro/previews/ariakit-ui-shell-static/",
      route.request().url(),
    );
    const response = await route.fetch({ url: url.href });
    const html = await response.text();
    const body = html.replace("<html", "<html data-preview-open");
    await route.fulfill({ response, body });
  });
  await page.goto(COMBOBOX_GROUP_GUIDE, { waitUntil: "commit" });
  const iframe = await waitForShownFrame(page, "Combobox Group");
  const toggle = iframe
    .contentFrame()
    .getByRole("button", { name: "Toggle sidebar", exact: true });
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
});

test("preview card frames fill their tiles like inline previews", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/tooltip/");
  const iframe = page.locator('iframe[title="Tooltip"]');
  // The next tile in the grid renders its example inline. The tile shares a row
  // on wider screens, so it hides its handle, which still names the viewport it
  // resizes. At this width, each tile has a row of its own, as tall as the
  // other.
  const card = page.getByRole("region", {
    name: "Keyboard Shortcuts",
    exact: true,
  });
  const handle = card.getByRole("separator", {
    name: "Resize preview",
    exact: true,
    includeHidden: true,
  });
  const viewportId = await handle.getAttribute("aria-controls");
  const inlineViewport = page.locator(`[id="${viewportId}"]`);
  const inlineBox = await inlineViewport.boundingBox();
  const frameBox = await iframe.boundingBox();
  expect(frameBox).not.toBeNull();
  expect(inlineBox).not.toBeNull();
  if (!frameBox || !inlineBox) return;
  expect(frameBox.height).toBe(inlineBox.height);
});

test("preview cards show an example that throws", async ({ page }) => {
  // A broken example throws as it renders, so it never mounts.
  const routedFrames = await routeExampleModules(page, (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: "export default function Example() { throw new Error('Example'); }",
    }),
  );
  await page.goto(COMBOBOX_GROUP_GUIDE, { waitUntil: "commit" });
  await waitForShownFrame(page, "Combobox Group");
  expect(routedFrames).toContain("/react/previews/combobox-group/");
});

for (const width of [1600, 700]) {
  test(`preview grid cards that share a row hide the resize handle at ${width}px`, async ({
    page,
  }) => {
    // At 700px, the grid stacks every card, including the ones that share a row
    // on wider screens.
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, "/react/recipes/skeleton/");
    for (const [title, shown] of [
      ["Animations", true],
      ["Timing", false],
    ] as const) {
      const card = page.getByRole("region", { name: title, exact: true });
      await card.scrollIntoViewIfNeeded();
      // The card hydrates when it scrolls into view, and then measures the
      // width that the handle can resize to. On a slow runner, the cards on
      // this page can take longer than the assertion timeout to hydrate, so the
      // wait uses the test budget, like the preview hydration wait in
      // withFramework.
      // https://github.com/ariakit/ariakit/issues/8001
      const handle = card.getByRole("separator", {
        name: "Resize preview",
        exact: true,
        includeHidden: true,
      });
      await handle
        .and(page.locator(":not([aria-valuemax='0'])"))
        .waitFor({ state: "attached" });
      await expect(handle).toBeVisible({ visible: shown });
    }
  });
}

for (const framework of ["react", "solid"]) {
  test(`${framework} separator page uses its framework preview`, async ({
    page,
  }) => {
    await gotoAndSettle(page, `/${framework}/components/separator/`);
    // The site navigation also links to the Separator page, so the preview link
    // is queried within the preview card region.
    const card = page.getByRole("region", { name: "Separator", exact: true });
    // The card's resize handle is also a separator, so the example's separator
    // is queried within the viewport that the handle controls.
    const handle = card.getByRole("separator", {
      name: "Resize preview",
      exact: true,
      includeHidden: true,
    });
    const viewportId = await handle.getAttribute("aria-controls");
    await expect(
      page.locator(`[id="${viewportId}"]`).getByRole("separator"),
    ).toBeVisible();
    await expect(
      card.getByRole("link", {
        name: "Open preview in a new tab",
        exact: true,
      }),
    ).toHaveAttribute("href", `/${framework}/previews/components/separator/`);
    // The code of the tile shows in its row of the code sidebar.
    await card.getByRole("button", { name: "Get code", exact: true }).click();
    await expect(card.getByRole("tabpanel")).toContainText(
      `@ariakit/${framework}`,
    );
  });
}

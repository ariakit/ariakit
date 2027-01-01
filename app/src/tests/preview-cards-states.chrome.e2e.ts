import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { withoutPlus } from "#app/test-utils/plus.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import {
  GROUPED_OPTIONS_GUIDE,
  routeExampleModules,
  waitForFrameHydration,
  waitForShownFrame,
} from "./preview-cards.e2e-helper.ts";

test("preview cards reload the page in their frame", async ({ page }) => {
  await gotoAndSettle(page, GROUPED_OPTIONS_GUIDE);
  const iframe = page.locator('iframe[title="Grouped Options"]');
  const preview = await waitForFrameHydration(iframe);
  const combobox = preview.getByRole("combobox", { name: "Room" });
  await combobox.fill("orch");
  await preview.getByRole("option", { name: /Orchard/ }).click();
  await expect(combobox).toHaveValue("Orchard");

  const card = page.getByRole("region", { name: "Grouped Options" });
  await card.getByRole("button", { name: "Reload preview" }).click();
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
  await page.goto(GROUPED_OPTIONS_GUIDE, { waitUntil: "commit" });
  const iframe = await waitForShownFrame(page, "Grouped Options");
  expect(routedFrames).toContain("/react/previews/combobox/grouped-options/");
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
  await page.route(
    "**/react/previews/combobox/grouped-options/",
    async (route) => {
      const url = new URL(
        "/astro/previews/ariakit-ui-shell-static/",
        route.request().url(),
      );
      const response = await route.fetch({ url: url.href });
      const html = await response.text();
      const body = html.replace("<html", "<html data-preview-open");
      await route.fulfill({ response, body });
    },
  );
  await page.goto(GROUPED_OPTIONS_GUIDE, { waitUntil: "commit" });
  const iframe = await waitForShownFrame(page, "Grouped Options");
  const toggle = iframe
    .contentFrame()
    .getByRole("button", { name: "Toggle sidebar" });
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
  const card = page.getByRole("region", { name: "Keyboard Shortcuts" });
  const handle = card.getByRole("separator", {
    name: "Resize preview",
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
  await page.goto(GROUPED_OPTIONS_GUIDE, { waitUntil: "commit" });
  await waitForShownFrame(page, "Grouped Options");
  expect(routedFrames).toContain("/react/previews/combobox/grouped-options/");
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
      const card = page.getByRole("region", { name: title });
      await card.scrollIntoViewIfNeeded();
      // The card hydrates when it scrolls into view, and then measures the
      // width that the handle can resize to. On a slow runner, the cards on
      // this page can take longer than the assertion timeout to hydrate, so the
      // wait uses the test budget, like the preview hydration wait in
      // withFramework.
      // https://github.com/ariakit/ariakit/issues/8001
      const handle = card.getByRole("separator", {
        name: "Resize preview",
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
  test(`${framework} separator page shows only its example and the elements`, async ({
    page,
  }) => {
    test.skip(...withoutPlus);
    await gotoAndSettle(page, `/${framework}/components/separator/`);
    const example = page.locator("[data-example-card]").first();
    // The example renders in the page itself.
    await expect(example.getByRole("separator")).toBeVisible();
    await expect(example.locator("iframe")).toHaveCount(0);
    const code = example.getByRole("region", { name: "TSX code" });
    await expect(code).toHaveText(
      /^<div>\s*Item\s*<Separator orientation="horizontal" \/>\s*Item\s*<\/div>$/,
    );
    // The box has none of the controls of a preview card.
    await expect(example.getByRole("heading")).toHaveCount(0);
    await expect(example.getByRole("link")).toHaveCount(0);
    await expect(example.getByRole("button")).toHaveCount(1);
    await expect(example.getByRole("button", { name: "Copy" })).toBeVisible();
    // The API reference has pages of its own.
    await expect(page.getByText("Optional Props")).toHaveCount(0);
  });

  test(`${framework} separator page shows a second example in its text`, async ({
    page,
  }) => {
    test.skip(...withoutPlus);
    await gotoAndSettle(page, `/${framework}/components/separator/`);
    await expect(page.locator("[data-example-card]")).toHaveCount(2);
    const example = page.locator("[data-example-card]").nth(1);
    const separator = example.getByRole("separator");
    await expect(separator).toBeVisible();
    await expect(separator).toHaveAttribute("aria-orientation", "vertical");
    await expect(
      example.getByRole("region", { name: "TSX code" }),
    ).toContainText('<Separator orientation="vertical" />');
    // WebKit can hang when a band of main is inside more than one other band.
    // https://bugs.webkit.org/show_bug.cgi?id=268595
    const band = ".ui-shell-main-band";
    await expect(page.locator(`${band} ${band}`)).not.toHaveCount(0);
    await expect(page.locator(`${band} ${band} ${band}`)).toHaveCount(0);
  });
}

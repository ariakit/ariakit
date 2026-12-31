import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import {
  waitForFrameHydration,
  waitForShownFrame,
  widenExample,
} from "./preview-cards.e2e-helper.ts";

// Chrome moves through the frame history with the Navigation API. WebKit adds
// no history entries for frames, so the frame keeps its own entries.
test("Next.js preview cards follow routes in their browser chrome", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/tabs/");
  const card = page.getByRole("region", {
    name: "Tabs with the Next.js App Router",
  });
  const address = card.getByRole("textbox", { name: "Address" });
  const iframe = page.locator(
    'iframe[title="Tabs with the Next.js App Router"]',
  );
  await iframe.scrollIntoViewIfNeeded();
  // A click on a tab link before Next.js hydrates the tabs loads a new
  // document, which starts a new frame history in WebKit. The card shows the
  // frame after its load event, which in practice comes after hydration.
  // https://github.com/ariakit/ariakit/issues/8330
  await waitForShownFrame(page, "Tabs with the Next.js App Router");
  const preview = iframe.contentFrame();

  await expect(address).toHaveValue("/tabs/nextjs");
  await expect(card.getByRole("button", { name: "Back" })).toBeDisabled();
  await expect(card.getByRole("button", { name: "Forward" })).toBeDisabled();

  await preview.getByRole("tab", { name: "styles.css" }).click();
  await expect(address).toHaveValue("/tabs/nextjs/styles");
  await expect(
    card.getByRole("link", { name: "Open preview in a new tab" }),
  ).toHaveAttribute("href", /\/tabs\/nextjs\/styles$/);

  await card.getByRole("button", { name: "Back" }).click();
  await expect(address).toHaveValue("/tabs/nextjs");
  await expect(
    preview.getByRole("tabpanel", { name: "index.html" }),
  ).toBeVisible();
  await expect(card.getByRole("button", { name: "Back" })).toBeDisabled();

  await card.getByRole("button", { name: "Forward" }).click();
  await expect(address).toHaveValue("/tabs/nextjs/styles");
  await expect(
    preview.getByRole("tabpanel", { name: "styles.css" }),
  ).toBeVisible();
  await expect(card.getByRole("button", { name: "Forward" })).toBeDisabled();
  // The frame history stays inside the frame.
  await expect(page).toHaveURL(/\/react\/recipes\/tabs\/$/);
});

// Firefox already applies the color scheme of the docs page to its frames, so
// it cannot show whether the card sends the theme.
test("Next.js preview cards apply the site theme to their frames", async ({
  page,
  baseURL,
}) => {
  // The site stores a saved theme on its own origin, which the Next.js preview
  // cannot read.
  await page.addInitScript(
    (origin) => {
      if (location.origin !== origin) return;
      localStorage.setItem("app-theme:mode", "dark");
    },
    new URL(baseURL ?? "").origin,
  );
  await gotoAndSettle(page, "/react/recipes/tabs/");
  const iframe = page.locator(
    'iframe[title="Tabs with the Next.js App Router"]',
  );
  await iframe.scrollIntoViewIfNeeded();
  await waitForShownFrame(page, "Tabs with the Next.js App Router");
  const getPageColor = () =>
    page
      .locator("body")
      .evaluate((body) => getComputedStyle(body).backgroundColor);
  const getCanvasColor = () =>
    iframe
      .contentFrame()
      .locator("body")
      .evaluate((body) => getComputedStyle(body).backgroundColor);
  await expect.poll(getCanvasColor).toBe(await getPageColor());
});

test("Next.js preview cards show the loading state while their frame reloads", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/tabs/");
  const card = page.getByRole("region", {
    name: "Tabs with the Next.js App Router",
  });
  const iframe = page.locator(
    'iframe[title="Tabs with the Next.js App Router"]',
  );
  await iframe.scrollIntoViewIfNeeded();
  const viewport = iframe.locator("xpath=..");
  await waitForShownFrame(page, "Tabs with the Next.js App Router");
  const frame = await iframe
    .elementHandle()
    .then((element) => element?.contentFrame());

  // Holding the scripts and fonts of the reloaded page delays its load event,
  // so the page stays in the state that its embed script reports while it
  // parses. Stylesheets would also hold the embed script itself.
  const { promise: released, resolve: release } = Promise.withResolvers();
  await page.route("**/*", async (route) => {
    const request = route.request();
    const type = request.resourceType();
    if (request.frame() === frame && (type === "script" || type === "font")) {
      await released;
    }
    await route.continue();
  });
  await card.getByRole("button", { name: "Reload" }).click();
  await expect(viewport).toHaveAttribute("aria-busy", "true");

  release(undefined);
  await waitForShownFrame(page, "Tabs with the Next.js App Router");
});

// Only browser chrome follows the width of its bar, so the address keeps the
// room of the label in a narrow card.
test("Next.js preview cards hide the prompt label in narrow browser chrome", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/tabs/");
  const card = page.getByRole("region", {
    name: "Tabs with the Next.js App Router",
  });
  const copyPrompt = card.getByRole("button", { name: "Copy prompt" });
  // Without its label, the button is as wide as it is high.
  const getLabelRoom = async () => {
    const box = await copyPrompt.boundingBox();
    return box && box.width - box.height;
  };
  await expect.poll(getLabelRoom).toBeGreaterThan(1);
  // A phone viewport makes the bar of the tile narrower than 32rem.
  await page.setViewportSize({ width: 390, height: 800 });
  await expect.poll(getLabelRoom).toBeLessThanOrEqual(1);
  // The bar widens again, so the label shows again.
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect.poll(getLabelRoom).toBeGreaterThan(1);
});

// In Firefox on CI, the other frame didn't take focus from the card when the
// test clicked into it, so the test runs in Chrome and Safari only.
test("preview card frames take focus from another frame after a horizontal scroll", async ({
  page,
}) => {
  // The gallery has two frames.
  await gotoAndSettle(page, "/react/recipes/combobox/");
  const card = page
    .getByRole("region", { name: "Grouped Options" })
    .locator("[data-preview-card]");
  const iframe = page.locator('iframe[title="Grouped Options"]');
  const frame = await waitForFrameHydration(iframe);
  await waitForShownFrame(page, "Grouped Options");
  const html = frame.locator("html");
  const otherIframe = page.locator(
    'iframe[title="Links with Highlighted Matches"]',
  );
  const otherFrame = await waitForFrameHydration(otherIframe);
  await waitForShownFrame(page, "Links with Highlighted Matches");
  await widenExample(frame.locator("body"));
  await expect
    .poll(() => html.evaluate((el) => el.scrollWidth > el.clientWidth))
    .toBe(true);

  // The person works in the other frame first.
  const otherCombobox = otherFrame.getByRole("combobox", {
    name: "How can we help?",
  });
  await otherCombobox.click();
  await expect(otherCombobox).toBeFocused();
  await iframe.scrollIntoViewIfNeeded();
  const box = await iframe.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(200, 0);
  // The card takes focus, as a click on it does, so going back to the other
  // frame moves focus in the docs page and makes this frame inactive again.
  await expect(card).toBeFocused();
  await expect(html).toHaveAttribute("data-preview-active", "");
  await otherIframe.click({ position: { x: 8, y: 8 } });
  await expect(html).not.toHaveAttribute("data-preview-active", "");
});

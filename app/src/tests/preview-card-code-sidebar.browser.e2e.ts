import type { Locator } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { flushFrames, gotoAndSettle } from "#app/test-utils/preview.ts";

// The sidebar lays out beside the content of main from 80rem.
test.use({ viewport: { width: 1512, height: 900 } });

// A card hydrates as it comes near the viewport, and a click before then does
// nothing. Astro removes the ssr attribute of the island once it hydrates.
async function waitForCardHydration(card: Locator) {
  await card.scrollIntoViewIfNeeded();
  await expect(card.locator("astro-island").first()).not.toHaveAttribute("ssr");
}

async function getTop(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("The element has no box");
  return box.y;
}

// A tile can have a height in half pixels, and the page scrolls in whole
// pixels, so a row that stays in place can move by less than a pixel.
async function getDistance(locator: Locator, top: number) {
  return Math.abs((await getTop(locator)) - top);
}

test("the code sidebar shows the code of each example beside it", async ({
  page,
}) => {
  // The jump to the end of the gallery below can take seconds on a busy runner.
  test.slow();
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = page.getByRole("region", {
    name: "Progress Tracking",
    exact: true,
  });
  await waitForCardHydration(card);
  const top = await getTop(card);

  const getCode = card.getByRole("button", { name: "Get code", exact: true });
  await getCode.click();
  await expect(getCode).toHaveAttribute("aria-pressed", "true");

  // The site navigation and the table of contents hide while the code shows.
  await expect(
    page.getByRole("navigation", { name: "Site", exact: true }),
  ).not.toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "On this page", exact: true }),
  ).not.toBeVisible();
  await expect(
    page.getByRole("button", { name: "Toggle navigation", exact: true }),
  ).toHaveAttribute("aria-expanded", "false");

  // The card stays at its place on the screen, and its code is beside it in its
  // row.
  const tabs = card.getByRole("tablist", { name: "Files", exact: true });
  await expect(
    card.getByRole("tab", { name: "index.tsx", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await expect.poll(() => getDistance(card, top)).toBeLessThanOrEqual(1);
  const cardBox = await card
    .getByRole("heading", { name: "Progress Tracking", exact: true })
    .boundingBox();
  const tabsBox = await tabs.boundingBox();
  const rowBox = await card.boundingBox();
  expect(cardBox).not.toBeNull();
  expect(tabsBox).not.toBeNull();
  expect(rowBox).not.toBeNull();
  if (!cardBox || !tabsBox || !rowBox) return;
  expect(tabsBox.x).toBeGreaterThan(cardBox.x + cardBox.width);
  expect(tabsBox.y).toBeGreaterThan(rowBox.y);
  expect(tabsBox.y + tabsBox.height).toBeLessThan(rowBox.y + rowBox.height);

  // The other rows on the screen get their code, one on each frame, and then
  // the rows that come near the screen. The jump waits for the rows on the
  // screen, so a slow runner doesn't render their code and the code at the end
  // at once.
  await expect(
    page
      .getByRole("region", { name: "Top Bar", exact: true })
      .getByRole("tab", { name: "index.tsx", exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Shortcut Hints", exact: true })
      .getByRole("tab", { name: "index.tsx", exact: true }),
  ).toBeVisible();
  const lastCard = page.getByRole("region", {
    name: "Compact Rows",
    exact: true,
  });
  await lastCard.scrollIntoViewIfNeeded();
  // The jump hydrates the cards at the end of the gallery, and the rows near
  // them render their code, one on each frame. A busy runner can take over the
  // default 5 seconds for that work.
  await expect(
    lastCard.getByRole("tab", { name: "index.tsx", exact: true }),
  ).toBeVisible({
    timeout: 20_000,
  });

  // Escape closes the sidebar, and the card is back at its place on the screen.
  await card.scrollIntoViewIfNeeded();
  const openTop = await getTop(card);
  await page.keyboard.press("Escape");
  await expect(getCode).toHaveAttribute("aria-pressed", "false");
  await expect(
    card.getByRole("tab", { name: "index.tsx", exact: true }),
  ).not.toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Site", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "On this page", exact: true }),
  ).toBeVisible();
  await expect.poll(() => getDistance(card, openTop)).toBeLessThanOrEqual(1);
});

test("a card keeps its height and sticks beside its expanded code", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/code-block/");
  const card = page.getByRole("region", { name: "File Tabs", exact: true });
  await waitForCardHydration(card);

  await card.getByRole("button", { name: "Get code", exact: true }).click();
  // The card is the window of the example, with its bar, in the row.
  const previewCard = card.locator("[data-preview-card]");
  const getHeight = async (locator: Locator) =>
    (await locator.boundingBox())?.height ?? 0;
  // The code renders after the sidebar opens, and fills the height of the card.
  await card.getByRole("button", { name: /^Show all \d+ lines$/ }).click();
  await expect(
    card.getByRole("button", { name: "Show fewer lines", exact: true }),
  ).toBeVisible();
  const height = await getHeight(previewCard);
  expect(await getHeight(card)).toBeGreaterThan(height + 200);
  // All the lines show, so the page scrolls past them, not the code block.
  const getHiddenCode = () =>
    card
      .getByRole("tabpanel", { name: "index.tsx", exact: true })
      .evaluate((element) => {
        const scroll = element.querySelector("pre") ?? element;
        return scroll.scrollHeight - scroll.clientHeight;
      });
  await expect.poll(getHiddenCode).toBeLessThanOrEqual(1);

  // The row scrolls up past the header, and the card stays below the header
  // while the code scrolls past.
  const header = page.locator(".ui-shell-header");
  const headerBottom = await header.evaluate(
    (element) => element.getBoundingClientRect().bottom,
  );
  await card.evaluate((element, headerBottom) => {
    const { top } = element.getBoundingClientRect();
    window.scrollBy({ top: top - headerBottom + 200, behavior: "instant" });
  }, headerBottom);
  await expect
    .poll(async () => Math.abs((await getTop(previewCard)) - headerBottom))
    .toBeLessThanOrEqual(1);
  expect(await getTop(card)).toBeLessThan(headerBottom - 150);
  expect(await getHeight(previewCard)).toBeCloseTo(height, 0);
});

// A pointer over the button renders the code of the row in its hidden cell,
// where it shows 16 lines. The code doesn't render again when the sidebar
// opens, and still fits the card.
test("code that renders before the sidebar opens fits a taller card", async ({
  page,
}) => {
  // The code that renders on the hover below can take seconds on a busy runner.
  test.slow();
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = page.getByRole("region", { name: "Top Bar", exact: true });
  await waitForCardHydration(card);

  const getCode = card.getByRole("button", { name: "Get code", exact: true });
  await getCode.hover();
  // The cell skips its code, which leaves the accessibility tree, so the text
  // of the cell shows that the file arrived. The row and the rows near it
  // render their code, one on each frame, which a busy runner can take over the
  // default 5 seconds to do.
  await expect(card.locator("[data-code-cell]")).toContainText("import", {
    timeout: 20_000,
  });
  await getCode.click();
  await expect(getCode).toHaveAttribute("aria-pressed", "true");
  // The lines fit once the motion ends. More than 16 show, and they end less
  // than a line above the end of the card.
  const lines = card
    .getByRole("tabpanel", { name: "index.tsx", exact: true })
    .locator("pre");
  const getLineHeight = () =>
    lines.evaluate((element) =>
      Number.parseFloat(getComputedStyle(element).lineHeight),
    );
  const getLineCount = async () => {
    const box = await lines.boundingBox();
    return Math.floor((box?.height ?? 0) / (await getLineHeight()));
  };
  await expect.poll(getLineCount).toBeGreaterThan(16);
  const getBottom = async (locator: Locator) => {
    const box = await locator.boundingBox();
    if (!box) throw new Error("The element has no box");
    return box.y + box.height;
  };
  const cardBottom = await getBottom(card.locator("[data-preview-card]"));
  const gap = cardBottom - (await getBottom(lines));
  expect(gap).toBeGreaterThanOrEqual(0);
  expect(gap).toBeLessThan(await getLineHeight());
});

test("the site navigation closes the code sidebar", async ({ page }) => {
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = page.getByRole("region", {
    name: "Progress Tracking",
    exact: true,
  });
  await waitForCardHydration(card);
  const getCode = card.getByRole("button", { name: "Get code", exact: true });
  await getCode.click();
  await expect(getCode).toHaveAttribute("aria-pressed", "true");
  await page
    .getByRole("button", { name: "Toggle navigation", exact: true })
    .click();
  await expect(getCode).toHaveAttribute("aria-pressed", "false");
  await expect(
    page.getByRole("navigation", { name: "Site", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Toggle navigation", exact: true }),
  ).toHaveAttribute("aria-expanded", "true");
});

test("the code sidebar starts closed on the next page", async ({ page }) => {
  // The test loads two pages and opens the sidebar on each, which can take over
  // 30 seconds on a busy runner.
  test.slow();
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = page.getByRole("region", {
    name: "Progress Tracking",
    exact: true,
  });
  await waitForCardHydration(card);
  await card.getByRole("button", { name: "Get code", exact: true }).click();
  await expect(
    page.getByRole("navigation", { name: "Site", exact: true }),
  ).not.toBeVisible();
  // The rows get their code after the motion, one on each frame. A navigation
  // during that work waits for it, which can take over 5 seconds on a busy
  // runner, so the link waits for the code of this row and the next one.
  await expect(
    card.getByRole("tab", { name: "index.tsx", exact: true }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page
      .getByRole("region", { name: "Shortcut Hints", exact: true })
      .getByRole("tab", { name: "index.tsx", exact: true }),
  ).toBeVisible({
    timeout: 20_000,
  });
  // The client router loads the next page, where the code is closed and the
  // site navigation shows. The code opens there too. The link of the header
  // needs no scroll down the gallery, which would hydrate the cards at its end
  // and render their code during the navigation.
  await page
    .getByRole("navigation", { name: "Main", exact: true })
    .getByRole("link", { name: "Components", exact: true })
    .click();
  // The client router changes the URL once it has taken a picture of this page,
  // with the code of its rows, and swapped it, which a busy runner can take
  // over the default 5 seconds to do.
  await expect(page).toHaveURL(/\/react\/components\//, { timeout: 15_000 });
  await expect(
    page.getByRole("navigation", { name: "Site", exact: true }),
  ).toBeVisible();
  const nextCard = page
    .getByRole("region")
    .filter({
      has: page.getByRole("button", { name: "Get code", exact: true }),
    })
    .first();
  await waitForCardHydration(nextCard);
  const getCode = nextCard.getByRole("button", {
    name: "Get code",
    exact: true,
  });
  await expect(getCode).toHaveAttribute("aria-pressed", "false");
  await getCode.click();
  await expect(getCode).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("navigation", { name: "Site", exact: true }),
  ).not.toBeVisible();
});

test("Escape closes a popup of an example and keeps the code sidebar open", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/breadcrumb/");
  const card = page.getByRole("region", {
    name: "Whole-Step Select for Switching Neighbors",
    exact: true,
  });
  await waitForCardHydration(card);

  const getCode = card.getByRole("button", { name: "Get code", exact: true });
  await getCode.click();
  await expect(getCode).toHaveAttribute("aria-pressed", "true");
  // The select of the example handles Escape, so the sidebar doesn't close.
  await card
    .getByRole("combobox", { name: "Switch section", exact: true })
    .click();
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).not.toBeVisible();
  await expect(getCode).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("navigation", { name: "Site", exact: true }),
  ).not.toBeVisible();
});

test("the code sidebar moves the focus in the code of a row to the button of that row", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = page.getByRole("region", {
    name: "Progress Tracking",
    exact: true,
  });
  await waitForCardHydration(card);
  await card.getByRole("button", { name: "Get code", exact: true }).click();
  // The focus is in the code of the next row, not the row that opened it.
  const nextRow = page.getByRole("region", {
    name: "Shortcut Hints",
    exact: true,
  });
  await nextRow.getByRole("tab", { name: "index.tsx", exact: true }).click();
  await expect(
    nextRow.getByRole("tab", { name: "index.tsx", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  const getCode = nextRow.getByRole("button", {
    name: "Get code",
    exact: true,
  });
  await expect(getCode).toHaveAttribute("aria-pressed", "false");
  await expect(getCode).toBeFocused();
});

test("the close button of the code sidebar closes it", async ({ page }) => {
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = page.getByRole("region", {
    name: "Progress Tracking",
    exact: true,
  });
  await waitForCardHydration(card);
  const getCode = card.getByRole("button", { name: "Get code", exact: true });
  await getCode.click();
  await expect(getCode).toHaveAttribute("aria-pressed", "true");
  // The close button of each row only shows where the sidebar covers the page.
  await page.getByRole("button", { name: "Close code", exact: true }).click();
  await expect(getCode).toHaveAttribute("aria-pressed", "false");
  await expect(
    page.getByRole("navigation", { name: "Site", exact: true }),
  ).toBeVisible();
});

test("the code of a row covers its card on a phone, with its own close button", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = page.getByRole("region", {
    name: "Progress Tracking",
    exact: true,
  });
  await waitForCardHydration(card);

  const getCode = card.getByRole("button", { name: "Get code", exact: true });
  await getCode.focus();
  await page.keyboard.press("Enter");
  // The sidebar covers the card with its button, so the focus moves to the
  // close button of the code, and a phone has no Escape key. The covered card
  // leaves the accessibility tree once the motion ends, which a busy computer
  // can reach before a check of the pressed state of its button.
  const close = card.getByRole("button", { name: "Close code", exact: true });
  await expect(close).toBeFocused();
  // The covered cards leave the focus order once the motion ends.
  await expect(getCode).toBeHidden();
  await page.keyboard.press("Shift+Tab");
  await expect(page.locator("[data-code-cell] :focus")).toHaveCount(1);
  await close.click();
  await expect(getCode).toHaveAttribute("aria-pressed", "false");
  await expect(getCode).toBeFocused();
});

test("the focus in a row moves to the button in its place when the width changes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = page.getByRole("region", {
    name: "Progress Tracking",
    exact: true,
  });
  await waitForCardHydration(card);

  const getCode = card.getByRole("button", { name: "Get code", exact: true });
  await getCode.focus();
  await page.keyboard.press("Enter");
  const close = card.getByRole("button", { name: "Close code", exact: true });
  await expect(close).toBeFocused();
  // The sidebar reacts to the width once the motion ends.
  await expect(getCode).toBeHidden();
  // From 80rem, the code shows beside the card, and the close button of the row
  // hides.
  await page.setViewportSize({ width: 1512, height: 844 });
  await expect(getCode).toBeFocused();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(close).toBeFocused();
});

test("a card stays beside the code that covers part of its Get code button", async ({
  page,
}) => {
  // Main is a little wider than the code, which covers a part of the button.
  await page.setViewportSize({ width: 900, height: 900 });
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = page.getByRole("region", {
    name: "Progress Tracking",
    exact: true,
  });
  await waitForCardHydration(card);
  const getCode = card.getByRole("button", { name: "Get code", exact: true });
  await getCode.focus();
  await page.keyboard.press("Enter");
  await expect(getCode).toHaveAttribute("aria-pressed", "true");
  // The focus would move in the same update that presses the button.
  await expect(getCode).toBeFocused();
  // On a phone, the code covers the card. The card shows again when main gets
  // wider.
  await page.setViewportSize({ width: 390, height: 900 });
  await expect(getCode).toBeHidden();
  await page.setViewportSize({ width: 900, height: 900 });
  await expect(getCode).toBeVisible();
});

test("Escape closes the drawer over the code sidebar and keeps the code open", async ({
  page,
}) => {
  // Below 48rem, a drawer replaces the site navigation.
  await page.setViewportSize({ width: 700, height: 900 });
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = page.getByRole("region", {
    name: "Progress Tracking",
    exact: true,
  });
  await waitForCardHydration(card);

  const getCode = card.getByRole("button", { name: "Get code", exact: true });
  await getCode.click();
  // The code covers the card once the motion ends, and the card leaves the
  // accessibility tree, so the close button of the code shows the open state.
  await expect(
    card.getByRole("button", { name: "Close code", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Open menu", exact: true }).click();
  const drawer = page.getByRole("navigation", { name: "Menu", exact: true });
  await expect(drawer).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).not.toBeVisible();
  // The code sidebar would close in the update of its view transition, which
  // runs after the next frame captures the page.
  await flushFrames(page);
  // The code covers the card, so the code shows with its own close button.
  await expect(
    card.getByRole("button", { name: "Close code", exact: true }),
  ).toBeVisible();
});

test("the code sidebar keeps the row in view in place when the code with the focus is off the screen", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = page.getByRole("region", {
    name: "Progress Tracking",
    exact: true,
  });
  await waitForCardHydration(card);
  await card.getByRole("button", { name: "Get code", exact: true }).click();
  // The focus stays in the code of the last row while the page scrolls to a row
  // far from it and from the row that opened the sidebar.
  const lastCard = page.getByRole("region", {
    name: "Compact Rows",
    exact: true,
  });

  // A row gets its code once it comes near the screen.
  await lastCard.scrollIntoViewIfNeeded();
  await lastCard.getByRole("tab", { name: "index.tsx", exact: true }).click();
  await expect(
    lastCard.getByRole("tab", { name: "index.tsx", exact: true }),
  ).toBeFocused();
  const otherCard = page.getByRole("region", {
    name: "Avatar Links",
    exact: true,
  });
  await otherCard.evaluate((element) => element.scrollIntoView());
  const top = await getTop(otherCard);
  await page.keyboard.press("Escape");
  const getCode = lastCard.getByRole("button", {
    name: "Get code",
    exact: true,
  });
  await expect(getCode).toHaveAttribute("aria-pressed", "false");
  await expect(getCode).toBeFocused();
  await expect.poll(() => getDistance(otherCard, top)).toBeLessThanOrEqual(1);
});

test("Escape in the frame of an example closes the code sidebar after its popup", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/combobox-group/");
  const card = page.getByRole("region", {
    name: "Combobox Group",
    exact: true,
  });
  await waitForCardHydration(card);
  const getCode = card.getByRole("button", { name: "Get code", exact: true });
  await getCode.click();
  await expect(getCode).toHaveAttribute("aria-pressed", "true");
  const iframe = page.locator('iframe[title="Combobox Group"]');
  const preview = iframe.contentFrame();
  // The example handles the Escape that closes its popup.
  await preview
    .getByRole("combobox", { name: "Find records", exact: true })
    .click();
  await expect(preview.getByRole("listbox")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(preview.getByRole("listbox")).not.toBeVisible();
  await expect(getCode).toHaveAttribute("aria-pressed", "true");
  // An Escape that the example doesn't handle reaches the docs page.
  const frameBox = await iframe.boundingBox();
  if (!frameBox) throw new Error("The frame has no box");
  await iframe.click({ position: { x: 8, y: frameBox.height - 8 } });
  await page.keyboard.press("Escape");
  await expect(getCode).toHaveAttribute("aria-pressed", "false");
});

test("the code sidebar fits in main beside the theme panel", async ({
  page,
}) => {
  // The theme panel makes main narrower than the code sidebar.
  await page.setViewportSize({ width: 1100, height: 900 });
  await gotoAndSettle(page, "/react/recipes/navigation/");
  await page.getByRole("button", { name: "Theme", exact: true }).click();
  await expect(
    page.getByRole("radiogroup", { name: "Mode", exact: true }),
  ).toBeVisible();
  const card = page.getByRole("region", {
    name: "Progress Tracking",
    exact: true,
  });
  await waitForCardHydration(card);

  await card.getByRole("button", { name: "Get code", exact: true }).click();
  const copy = card.getByRole("button", {
    name: "Copy index.tsx",
    exact: true,
  });
  // The row gets its code after the motion, whose frames take a few hundred
  // milliseconds each in Firefox and Safari, and more on a busy runner.
  await expect(copy).toBeVisible({ timeout: 20_000 });
  const mainBox = await page.locator("main").boundingBox();
  const copyBox = await copy.boundingBox();
  expect(mainBox).not.toBeNull();
  expect(copyBox).not.toBeNull();
  if (!mainBox || !copyBox) return;
  expect(copyBox.x + copyBox.width).toBeLessThanOrEqual(
    mainBox.x + mainBox.width,
  );
});

test("the code sidebar covers the page beside the open theme panel", async ({
  page,
}) => {
  // The motion and each toggle of the theme panel lay out the page with the
  // code of its rows, which can take seconds in Firefox and Safari on a busy
  // runner.
  test.slow();
  const layout = { timeout: 20_000 };
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const theme = page.getByRole("button", { name: "Theme", exact: true });
  await theme.click();
  await expect(theme).toHaveAttribute("aria-expanded", "true");
  const card = page.getByRole("region", {
    name: "Progress Tracking",
    exact: true,
  });
  await waitForCardHydration(card);

  await card.getByRole("button", { name: "Get code", exact: true }).click();
  // The row gets its code after the motion.
  await expect(
    card.getByRole("tab", { name: "index.tsx", exact: true }),
  ).toBeVisible(layout);
  // The end of the intro text, less the start of the text of the code sidebar.
  const intro = page.getByText(/^Sidebars, top bars, tab bars/);
  const sidebarText = page.getByText(
    "Each example shows its code beside it as you scroll.",
    { exact: true },
  );
  const getIntroOverlap = async () => {
    const introBox = await intro.boundingBox();
    const sidebarBox = await sidebarText.boundingBox();
    if (!introBox || !sidebarBox) return Number.NaN;
    return introBox.x + introBox.width - sidebarBox.x;
  };
  // The 20rem theme panel leaves the page 74.5rem of the 94.5rem screen, under
  // the 80rem where the code shows beside the content, so the code covers the
  // page: the intro runs under it, and the row has its own close button.
  const close = card.getByRole("button", { name: "Close code", exact: true });
  await expect(close).toBeVisible(layout);
  await expect.poll(getIntroOverlap, layout).toBeGreaterThan(0);
  // Without the panel, the page has room for the code beside the content.
  await theme.click();
  await expect(theme).toHaveAttribute("aria-expanded", "false");
  await expect(close).toBeHidden(layout);
  await expect.poll(getIntroOverlap, layout).toBeLessThanOrEqual(0);
  // The panel takes the room again while the code is open.
  await theme.click();
  await expect(theme).toHaveAttribute("aria-expanded", "true");
  await expect(close).toBeVisible(layout);
  await expect.poll(getIntroOverlap, layout).toBeGreaterThan(0);
});

// The theme panel can open during the motion that opens the sidebar.
// https://github.com/ariakit/ariakit/pull/8863#pullrequestreview-6364278160
test("the code sidebar covers the page when the theme panel opens during the motion", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = page.getByRole("region", {
    name: "Progress Tracking",
    exact: true,
  });
  await waitForCardHydration(card);

  // The motion animates the pseudo-elements of a view transition. The page
  // pauses them once they start, so the steps below run during the motion. No
  // state tells when they start, so the page looks for them on each frame.
  const holdMotion = page.evaluate(
    () =>
      new Promise<boolean>((resolve) => {
        const start = performance.now();
        const hold = () => {
          const pictures = document.getAnimations().filter((animation) => {
            if (!(animation.effect instanceof KeyframeEffect)) return false;
            const pseudo = animation.effect.pseudoElement ?? "";
            return pseudo.startsWith("::view-transition");
          });
          if (pictures.length) {
            for (const animation of pictures) {
              animation.pause();
            }
            resolve(true);
            return;
          }
          if (performance.now() - start > 10_000) {
            resolve(false);
            return;
          }
          requestAnimationFrame(hold);
        };
        requestAnimationFrame(hold);
      }),
  );
  await card.getByRole("button", { name: "Get code", exact: true }).click();
  expect(await holdMotion).toBe(true);
  // The page is at least 80rem wide, so the code shows beside it and the row
  // has no close button of its own.
  await expect(
    card.getByRole("button", { name: "Close code", exact: true }),
  ).toBeHidden();
  const theme = page.getByRole("button", { name: "Theme", exact: true });
  await theme.click();
  await expect(theme).toHaveAttribute("aria-expanded", "true");
  // The panel leaves the page less than 80rem, so the row has its own close
  // button before the motion ends.
  await expect(
    card.getByRole("button", { name: "Close code", exact: true }),
  ).toBeVisible();
  // The pictures are still paused, so the button showed during the motion, not
  // after a skipped transition.
  const resumed = await page.evaluate(() => {
    const pictures = document.getAnimations().filter((animation) => {
      if (animation.playState !== "paused") return false;
      if (!(animation.effect instanceof KeyframeEffect)) return false;
      const pseudo = animation.effect.pseudoElement ?? "";
      return pseudo.startsWith("::view-transition");
    });
    for (const animation of pictures) {
      animation.play();
    }
    return pictures.length;
  });
  expect(resumed).toBeGreaterThan(0);
});

test("preview frames keep their width during the motion in a browser without document.activeViewTransition", async ({
  page,
}) => {
  // Browsers such as Safari 18 run the motion without this property.
  await page.addInitScript(() => {
    Reflect.deleteProperty(Document.prototype, "activeViewTransition");
  });
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = page.getByRole("region", { name: "Top Bar", exact: true });
  await waitForCardHydration(card);
  const html = card.locator("iframe").contentFrame().locator("html");
  const getFrameWidth = () => html.evaluate((element) => element.clientWidth);
  const tileWidth = await getFrameWidth();
  // The page in the frame lays out at the width of the frame. No state tells
  // when the view transition of the motion runs, so the page samples the width
  // on each frame that animates its pictures, until they end.
  const widthsInMotion = page.evaluate(() => {
    const iframe = document.querySelector<HTMLIFrameElement>(
      'iframe[title="Top Bar"]',
    );
    // WebKit keeps the finished animations of the pictures in the list.
    const isMoving = () =>
      document.getAnimations().some((animation) => {
        if (animation.playState !== "running") return false;
        if (!(animation.effect instanceof KeyframeEffect)) return false;
        const pseudo = animation.effect.pseudoElement ?? "";
        return pseudo.startsWith("::view-transition");
      });
    return new Promise<number[]>((resolve) => {
      const widths: number[] = [];
      const start = performance.now();
      const sample = () => {
        if (isMoving()) {
          widths.push(
            iframe?.contentDocument?.documentElement.clientWidth ?? 0,
          );
        } else if (widths.length || performance.now() - start > 10_000) {
          resolve(widths);
          return;
        }
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
  });
  await card.getByRole("button", { name: "Get code", exact: true }).click();
  const widths = await widthsInMotion;
  expect(widths.length).toBeGreaterThan(0);
  expect(new Set(widths)).toEqual(new Set([tileWidth]));
  // The frame takes its new width once the motion ends.
  await expect.poll(getFrameWidth).not.toBe(tileWidth);
});

import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { flushFrames, gotoAndSettle } from "#app/test-utils/preview.ts";
import { widenExample } from "./preview-cards.e2e-helper.ts";

interface Point {
  x: number;
  y: number;
}

async function getCenter(locator: Locator): Promise<Point> {
  const box = await locator.boundingBox();
  if (!box) throw new Error("The element has no bounding box.");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

// Playwright can tap, but it cannot swipe, so the tests send touches through
// the Chrome DevTools Protocol. Chrome then scrolls as it would for a person.
async function openTouchscreen(page: Page) {
  const session = await page.context().newCDPSession(page);
  return {
    send: async (
      type: "touchStart" | "touchMove" | "touchEnd",
      touchPoints: Point[],
      timestamp?: number,
    ) => {
      await session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints,
        timestamp,
      });
    },
    [Symbol.asyncDispose]: () => session.detach(),
  };
}

interface SwipeParams {
  page: Page;
  from: Point;
  /**
   * How far the finger moves up, or down when it is negative. With a horizontal
   * swipe, how far it moves left, or right when it is negative.
   */
  distance: number;
  horizontal?: boolean;
  /**
   * Lifts the finger while it moves fast, so the page keeps scrolling.
   */
  fling?: boolean;
}

// Unless the swipe flings, the finger rests before it lifts, as the event
// timestamps tell Chrome, so the scroll stops with it. Chrome would take the
// next tap during a fling as a tap that stops the fling.
async function swipe({
  page,
  from,
  distance,
  horizontal = false,
  fling = false,
}: SwipeParams) {
  const { x, y } = from;
  const getPoint = (moved: number) => {
    if (horizontal) return { x: x - moved, y };
    return { x, y: y - moved };
  };
  await using touchscreen = await openTouchscreen(page);
  const steps = 10;
  const stepTime = fling ? 0.008 : 0.016;
  const start = Date.now() / 1000;
  const moveEnd = start + steps * stepTime;
  const end = fling ? moveEnd : moveEnd + 0.3;
  await touchscreen.send("touchStart", [{ x, y }], start);
  for (let step = 1; step <= steps; step++) {
    const point = getPoint((distance * step) / steps);
    await touchscreen.send("touchMove", [point], start + step * stepTime);
  }
  if (!fling) {
    await touchscreen.send("touchMove", [getPoint(distance)], end);
  }
  await touchscreen.send("touchEnd", [], end);
}

// A position in the padding of the example, away from its controls.
const paddingPosition = { x: 8, y: 120 };

async function getComboboxFrame(page: Page) {
  await gotoAndSettle(page, "/react/recipes/combobox-group/");
  const iframe = page.locator('iframe[title="Combobox Group"]');
  await iframe.scrollIntoViewIfNeeded();
  // The frame scrolls to the popup that it opens before the card shows it.
  await expect(iframe.locator("xpath=..")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  const frame = iframe.contentFrame();
  const listbox = frame.getByRole("listbox");
  await expect(listbox).toBeVisible();
  // The popup has more options than it fits, so a touch over it could scroll
  // it. Its contained overscroll would also keep the touch from the page.
  await expect.poll(() => isOverflowing(listbox)).toBe(true);
  return { frame, listbox };
}

async function findSlotsViewport(page: Page, card: Locator) {
  await gotoAndSettle(page, "/react/recipes/text-field/");
  await card.scrollIntoViewIfNeeded();
  // The card hydrates when it scrolls into view, and then measures the width
  // that the handle can resize to. The handle names the viewport it resizes.
  const handle = card.getByRole("separator", {
    name: "Resize preview",
    exact: true,
    includeHidden: true,
  });
  await handle.and(page.locator("[data-enabled]")).waitFor({
    state: "attached",
  });
  const viewportId = await handle.getAttribute("aria-controls");
  return page.locator(`[id="${viewportId}"]`);
}

function isOverflowing(locator: Locator) {
  return locator.evaluate(
    (element) => element.scrollHeight > element.clientHeight,
  );
}

async function getSlotsViewport(page: Page, card: Locator) {
  const viewport = await findSlotsViewport(page, card);
  // The example is taller than the card on a phone, so it scrolls in it.
  await expect.poll(() => isOverflowing(viewport)).toBe(true);
  return viewport;
}

function getPageScroll(page: Page) {
  return page.evaluate(() => window.scrollY);
}

function getScrollTop(locator: Locator) {
  return locator.evaluate((element) => element.scrollTop);
}

function getScrollLeft(locator: Locator) {
  return locator.evaluate((element) => element.scrollLeft);
}

test("preview card frames pass touch scrolling to the page until activated", async ({
  page,
}) => {
  const { frame, listbox } = await getComboboxFrame(page);
  // The browser picks the scroller when a touch starts, so the popup stops
  // before any touch.
  await expect(listbox).toHaveCSS("overflow-y", "hidden");
  const pageScroll = await getPageScroll(page);
  await swipe({ page, from: await getCenter(listbox), distance: 100 });
  await expect.poll(() => getPageScroll(page)).toBeGreaterThan(pageScroll);
  expect(await getScrollTop(listbox)).toBe(0);

  // The swipe is not an interaction, so the frame still ignores focus calls,
  // such as from a component that moves focus on hover.
  const combobox = frame.getByRole("combobox", {
    name: "Find records",
    exact: true,
  });
  await combobox.evaluate((element) => element.focus());
  await expect(combobox).not.toBeFocused();

  // A tap on the combobox moves focus into the frame, so the next touch scrolls
  // the popup.
  await combobox.tap();
  await expect(combobox).toBeFocused();
  await expect(listbox).toBeVisible();
  await expect(frame.locator("html")).toHaveAttribute(
    "data-preview-active",
    "",
  );
  await expect(listbox).toHaveCSS("overflow-y", "auto");
  await swipe({ page, from: await getCenter(listbox), distance: 100 });
  await expect.poll(() => getScrollTop(listbox)).toBeGreaterThan(0);

  // A swipe on the docs page makes the frame inactive again, even though focus
  // stays in it, so only a tap activates it again. The popup scrolled down, so
  // the next swipes move the finger down.
  const cardTitle = page
    .getByRole("region", { name: "Combobox Group", exact: true })
    .getByRole("heading", { name: "Combobox Group", exact: true });
  await cardTitle.scrollIntoViewIfNeeded();
  const cardScroll = await getPageScroll(page);
  await swipe({ page, from: await getCenter(cardTitle), distance: 100 });
  await expect.poll(() => getPageScroll(page)).toBeGreaterThan(cardScroll);
  await expect(combobox).toBeFocused();
  await expect(frame.locator("html")).not.toHaveAttribute(
    "data-preview-active",
    "",
  );
  // The frame still ignores focus calls, so an example that moves focus on its
  // own does not make it active again.
  const option = frame.getByRole("option", { name: /Emma Johnson/ });
  await option.evaluate((element) => element.focus());
  await expect(frame.locator("html")).not.toHaveAttribute(
    "data-preview-active",
    "",
  );
  await expect(listbox).toHaveCSS("overflow-y", "hidden");
  const inactiveScroll = await getPageScroll(page);
  const listboxScroll = await getScrollTop(listbox);
  await swipe({ page, from: await getCenter(listbox), distance: -100 });
  await expect.poll(() => getPageScroll(page)).toBeLessThan(inactiveScroll);
  expect(await getScrollTop(listbox)).toBe(listboxScroll);

  await combobox.tap();
  await expect(frame.locator("html")).toHaveAttribute(
    "data-preview-active",
    "",
  );
  await expect(listbox).toBeVisible();
  await expect(listbox).toHaveCSS("overflow-y", "auto");
  const activeScroll = await getScrollTop(listbox);
  await swipe({ page, from: await getCenter(listbox), distance: -100 });
  await expect.poll(() => getScrollTop(listbox)).toBeLessThan(activeScroll);
});

test("preview card frames take arrow keys after a touch on the docs page", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/app-shell/");
  const iframe = page.locator('iframe[title="Dashboard"]');
  await iframe.scrollIntoViewIfNeeded();
  // The card shows the frame once it has hydrated and the frame has loaded.
  await expect(iframe.locator("xpath=..")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  const frame = iframe.contentFrame();
  const root = frame.locator("html");
  await expect(root).toHaveAttribute("data-preview-hydrated", "");
  // The sidebar fits the frame, but it can overflow once the frame resizes, so
  // it stops before any touch.
  const sidebar = frame
    .getByRole("navigation", { name: "Primary", exact: true })
    .locator(".ui-shell-sidebar-body");
  expect(await isOverflowing(sidebar)).toBe(false);
  await expect(sidebar).toHaveCSS("overflow-y", "hidden");
  const today = frame.getByRole("radio", { name: "Today", exact: true });
  await today.tap();
  await expect(today).toBeFocused();
  await expect(root).toHaveAttribute("data-preview-active", "");

  const cardTitle = page
    .getByRole("region", { name: "Dashboard", exact: true })
    .getByRole("heading", { name: "Dashboard", exact: true });
  await cardTitle.scrollIntoViewIfNeeded();
  const pageScroll = await getPageScroll(page);
  await swipe({ page, from: await getCenter(cardTitle), distance: 40 });
  await expect.poll(() => getPageScroll(page)).toBeGreaterThan(pageScroll);
  await expect(root).not.toHaveAttribute("data-preview-active", "");

  // The radio group moves focus with the arrow keys, and the key brings the
  // person back to the frame.
  await page.keyboard.press("ArrowRight");
  await expect(
    frame.getByRole("radio", { name: "7D", exact: true }),
  ).toBeFocused();
  await expect(root).toHaveAttribute("data-preview-active", "");
});

test("inline previews pass touch scrolling to the page until tapped", async ({
  page,
}) => {
  const card = page.getByRole("region", { name: "Slots", exact: true });
  const viewport = await getSlotsViewport(page, card);
  // The browser picks the scroller when a touch starts, so the example stops
  // before any touch.
  await expect(viewport).toHaveCSS("overflow-y", "hidden");
  const pageScroll = await getPageScroll(page);
  await swipe({ page, from: await getCenter(viewport), distance: 100 });
  await expect.poll(() => getPageScroll(page)).toBeGreaterThan(pageScroll);
  expect(await getScrollTop(viewport)).toBe(0);

  // A tap in the example activates it, so the next touch scrolls it.
  await viewport.tap({ position: paddingPosition });
  await expect(viewport).toBeFocused();
  await expect(viewport).toHaveCSS("overflow-y", "auto");
  await swipe({ page, from: await getCenter(viewport), distance: 100 });
  await expect.poll(() => getScrollTop(viewport)).toBeGreaterThan(0);
  // A swipe that scrolls the example also cancels the pointer, and the card
  // updates the scroll lock on the next animation frame, so the example keeps
  // scrolling only if the cancel left it active.
  await flushFrames(page);
  await expect(viewport).toHaveCSS("overflow-y", "auto");

  // A swipe on the card outside the example makes it inactive again. Focus
  // stays in the example, so only the click of a tap activates it again. The
  // example scrolled to its end, so the next swipes move the finger down.
  const email = viewport.getByRole("textbox", { name: "Email", exact: true });
  await email.tap();
  await expect(email).toBeFocused();
  const cardTitle = card.getByRole("heading", { name: "Slots", exact: true });
  await cardTitle.scrollIntoViewIfNeeded();
  const cardScroll = await getPageScroll(page);
  await swipe({ page, from: await getCenter(cardTitle), distance: 100 });
  await expect.poll(() => getPageScroll(page)).toBeGreaterThan(cardScroll);
  await expect(email).toBeFocused();
  await expect(viewport).toHaveCSS("overflow-y", "hidden");
  const inactiveScroll = await getPageScroll(page);
  const viewportScroll = await getScrollTop(viewport);
  expect(viewportScroll).toBeGreaterThan(0);
  await swipe({ page, from: await getCenter(viewport), distance: -100 });
  await expect.poll(() => getPageScroll(page)).toBeLessThan(inactiveScroll);
  expect(await getScrollTop(viewport)).toBe(viewportScroll);

  await email.tap();
  await expect(viewport).toHaveCSS("overflow-y", "auto");
  const activeScroll = await getScrollTop(viewport);
  expect(activeScroll).toBeGreaterThan(0);
  await swipe({ page, from: await getCenter(viewport), distance: -100 });
  await expect.poll(() => getScrollTop(viewport)).toBeLessThan(activeScroll);
});

test("preview card frames scroll vertically after a horizontal swipe", async ({
  page,
}) => {
  const { frame, listbox } = await getComboboxFrame(page);
  const iframe = page.locator('iframe[title="Combobox Group"]');
  const root = frame.locator("html");
  await widenExample(frame.locator("body"));
  await expect
    .poll(() => root.evaluate((el) => el.scrollWidth > el.clientWidth))
    .toBe(true);
  await expect(listbox).toHaveCSS("overflow-y", "hidden");
  // A vertical swipe still scrolls the docs page.
  const inactiveScroll = await getPageScroll(page);
  await swipe({ page, from: await getCenter(listbox), distance: 100 });
  await expect.poll(() => getPageScroll(page)).toBeGreaterThan(inactiveScroll);
  expect(await getScrollLeft(root)).toBe(0);
  await expect(root).not.toHaveAttribute("data-preview-active", "");

  // A horizontal swipe does not move the docs page, so the frame takes it. The
  // popup contains its overscroll, so the swipe starts above it.
  const box = await iframe.boundingBox();
  if (!box) throw new Error("The frame has no bounding box.");
  const pageScroll = await getPageScroll(page);
  await swipe({
    page,
    from: { x: box.x + box.width / 2, y: box.y + 16 },
    distance: 100,
    horizontal: true,
  });
  await expect.poll(() => getScrollLeft(root)).toBeGreaterThan(0);
  await expect(root).toHaveAttribute("data-preview-active", "");
  await expect(listbox).toHaveCSS("overflow-y", "auto");
  expect(await getPageScroll(page)).toBe(pageScroll);
  const rootScroll = await getScrollTop(root);
  await swipe({
    page,
    from: { x: box.x + box.width / 2, y: box.y + 16 },
    distance: 100,
  });
  await expect.poll(() => getScrollTop(root)).toBeGreaterThan(rootScroll);
  expect(await getPageScroll(page)).toBe(pageScroll);
});

test("inline previews scroll vertically after a horizontal swipe", async ({
  page,
}) => {
  const card = page.getByRole("region", { name: "Slots", exact: true });
  const viewport = await getSlotsViewport(page, card);
  await widenExample(viewport);
  await expect
    .poll(() => viewport.evaluate((el) => el.scrollWidth > el.clientWidth))
    .toBe(true);
  await expect(viewport).toHaveCSS("overflow-y", "hidden");
  // A vertical swipe still scrolls the docs page.
  const inactiveScroll = await getPageScroll(page);
  await swipe({ page, from: await getCenter(viewport), distance: 100 });
  await expect.poll(() => getPageScroll(page)).toBeGreaterThan(inactiveScroll);
  expect(await getScrollTop(viewport)).toBe(0);
  await expect(viewport).toHaveCSS("overflow-y", "hidden");

  // A horizontal swipe does not move the docs page, so the example takes it.
  const pageScroll = await getPageScroll(page);
  await swipe({
    page,
    from: await getCenter(viewport),
    distance: 100,
    horizontal: true,
  });
  await expect.poll(() => getScrollLeft(viewport)).toBeGreaterThan(0);
  await expect(viewport).toHaveCSS("overflow-y", "auto");
  expect(await getPageScroll(page)).toBe(pageScroll);
  await swipe({ page, from: await getCenter(viewport), distance: 100 });
  await expect.poll(() => getScrollTop(viewport)).toBeGreaterThan(0);
  expect(await getPageScroll(page)).toBe(pageScroll);
});

test("preview card frames become active after a horizontal flick", async ({
  page,
}) => {
  const { frame } = await getComboboxFrame(page);
  const iframe = page.locator('iframe[title="Combobox Group"]');
  const root = frame.locator("html");
  await widenExample(frame.locator("body"));
  await expect
    .poll(() => root.evaluate((el) => el.scrollWidth > el.clientWidth))
    .toBe(true);
  // The finger lifts while it moves fast, and the frame keeps scrolling after
  // the touch ends. The popup contains its overscroll, so the flick starts
  // above it.
  const box = await iframe.boundingBox();
  if (!box) throw new Error("The frame has no bounding box.");
  await swipe({
    page,
    from: { x: box.x + box.width / 2, y: box.y + 16 },
    distance: 100,
    horizontal: true,
    fling: true,
  });
  await expect.poll(() => getScrollLeft(root)).toBeGreaterThan(0);
  await expect(root).toHaveAttribute("data-preview-active", "");
});

test("inline previews become active after a horizontal flick", async ({
  page,
}) => {
  const card = page.getByRole("region", { name: "Slots", exact: true });
  const viewport = await getSlotsViewport(page, card);
  await widenExample(viewport);
  await expect
    .poll(() => viewport.evaluate((el) => el.scrollWidth > el.clientWidth))
    .toBe(true);
  // The finger lifts while it moves fast, and the example keeps scrolling after
  // the touch ends.
  await swipe({
    page,
    from: await getCenter(viewport),
    distance: 100,
    horizontal: true,
    fling: true,
  });
  await expect.poll(() => getScrollLeft(viewport)).toBeGreaterThan(0);
  await expect(viewport).toHaveCSS("overflow-y", "auto");
});

test("inline previews stay inactive after a tap that stops the page", async ({
  page,
}) => {
  // Chromium suppresses the click of a tap that stops a fling on Android and
  // Aura platforms, such as Linux, but not on macOS, where the tap clicks and
  // activates the preview. Phones don't run Chromium's macOS build.
  // https://github.com/ariakit/ariakit/issues/8329
  test.skip(
    process.platform === "darwin",
    "Chromium on macOS clicks on a tap that stops a fling",
  );
  const card = page.getByRole("region", { name: "Slots", exact: true });
  const viewport = await getSlotsViewport(page, card);
  const header = await page.getByRole("banner").boundingBox();
  const pageSize = page.viewportSize();
  if (!header || !pageSize) throw new Error("The page has no header.");
  await swipe({
    page,
    from: await getCenter(viewport),
    distance: 300,
    fling: true,
  });
  // The tap lands on the part of the example that is on the screen while the
  // page still scrolls.
  const box = await viewport.boundingBox();
  if (!box) throw new Error("The example has no bounding box.");
  const top = Math.max(box.y, header.y + header.height);
  const bottom = Math.min(box.y + box.height, pageSize.height);
  const middle = (top + bottom) / 2;
  await page.touchscreen.tap(box.x + paddingPosition.x, middle);

  const pageScroll = await getPageScroll(page);
  await swipe({
    page,
    from: { x: box.x + box.width / 2, y: middle },
    distance: 50,
  });
  await expect.poll(() => getPageScroll(page)).toBeGreaterThan(pageScroll);
  expect(await getScrollTop(viewport)).toBe(0);
});

test("inline previews stop their scroll containers before they overflow", async ({
  page,
}) => {
  // The Slots example fits its card in this portrait viewport, and overflows it
  // once the viewport rotates, without a DOM change.
  await page.setViewportSize({ width: 393, height: 851 });
  const card = page.getByRole("region", { name: "Slots", exact: true });
  const viewport = await findSlotsViewport(page, card);
  expect(await isOverflowing(viewport)).toBe(false);
  await expect(viewport).toHaveCSS("overflow-y", "hidden");

  await page.setViewportSize({ width: 851, height: 393 });
  await expect.poll(() => isOverflowing(viewport)).toBe(true);
  await viewport.scrollIntoViewIfNeeded();
  const pageScroll = await getPageScroll(page);
  await swipe({ page, from: await getCenter(viewport), distance: 100 });
  await expect.poll(() => getPageScroll(page)).toBeGreaterThan(pageScroll);
  expect(await getScrollTop(viewport)).toBe(0);
});

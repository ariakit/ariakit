import { query } from "@ariakit/test/playwright";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { isPreviewHydrated } from "#app/lib/preview-hydration.ts";
import { slugify } from "#app/lib/string.ts";
import { getPreviewUrl, withDeferredVisualLoad } from "./preview.ts";
import type { ScreenshotOptions, ScreenshotRegion } from "./visual.ts";
import { viewports, waitForFonts } from "./visual.ts";

// Helpers for the tests of the ariakit-ui-* sandboxes, which render the
// examples of one Ariakit UI component in a grid of boxes built with
// app/src/components/ariakit-ui-example.react.tsx.

type WithFrameworkCallback = Parameters<typeof withDeferredVisualLoad>[1];
type Visual = (options: ScreenshotOptions) => Promise<void>;

// The color schemes that every Ariakit UI capture is taken in.
const colorSchemes = ["light", "dark"] as const;

export type ColorScheme = (typeof colorSchemes)[number];

type Capture = (colorScheme: ColorScheme) => Promise<void>;

// Safari on the macOS runners can take several seconds for one capture of a
// tall sandbox, and a new baseline needs two identical captures in a row, which
// the default five seconds do not cover.
const CAPTURE_TIMEOUT = 30_000;

// Keep the existing capture-height bound at CSS scale.
const MAX_CAPTURE_HEIGHT = 16_383;

/**
 * Room around an overlay that renders in a portal, so its capture takes in the
 * anchor beside it: the 8px gutter and a field or a button up to 48px tall.
 */
export const OVERLAY_CLIP_MARGIN = 64;

/**
 * Runs the visual tests of a sandbox. Each test runs at the desktop size of its
 * captures and can take a capture in each color scheme.
 */
export function withCaptures(dirname: string, callback: WithFrameworkCallback) {
  withDeferredVisualLoad(dirname, async (params) => {
    params.test.use({ viewport: viewports.desktop });
    // Page captures extend this budget for each extra example card.
    params.test.describe.configure({ timeout: 120_000 });
    return callback(params);
  });
}

/**
 * Runs `capture` in each color scheme. The sandbox follows the system color
 * scheme, and components such as `PopoverArrow` read computed colors when they
 * mount, so the sandbox loads again in each scheme, and `capture` sets up the
 * state it captures from the start.
 */
export function forEachColorScheme(page: Page, capture: Capture) {
  return loadInEachColorScheme(page, getPreviewUrl(page), capture);
}

/**
 * Runs `capture` in each color scheme, like `forEachColorScheme`, on a page
 * that renders only the example boxes with the given titles. The other boxes
 * hold their grid cells empty, so the page loads much faster and the boxes keep
 * their widths. The boxes can sit higher on the page than in the full sandbox.
 */
export function forEachColorSchemeOf(
  page: Page,
  examples: string[],
  capture: Capture,
) {
  const params = new URLSearchParams(
    examples.map((example) => ["example", example]),
  );
  const url = `${getPreviewUrl(page)}isolated/?${params}`;
  return loadInEachColorScheme(page, url, capture);
}

async function loadInEachColorScheme(
  page: Page,
  url: string,
  capture: Capture,
) {
  for (const colorScheme of colorSchemes) {
    // A pointer left over an element from the previous scheme does not move
    // when the capture hovers that element again, and a tooltip waits for a
    // pointer move. The left edge of the viewport is in the padding of the grid
    // at every scroll position.
    await page.mouse.move(0, 0);
    await page.emulateMedia({ colorScheme });
    // A new navigation rather than a reload, which would restore the scroll
    // position of the previous scheme after the capture started scrolling.
    await page.goto(url, { waitUntil: "load" });
    await page.waitForFunction(isPreviewHydrated);
    // The text of a preview can start loading its font only after hydration,
    // and a font swap can move the elements that the capture is about to
    // interact with.
    await waitForFonts(page);
    await capture(colorScheme);
  }
}

/** The options that capture one element in a color scheme. */
export function getCapture(
  element: Locator,
  colorScheme: ColorScheme,
  options: ScreenshotOptions,
) {
  return {
    element,
    viewports: { desktop: viewports.desktop },
    styles: { [colorScheme]: {} },
    timeout: CAPTURE_TIMEOUT,
    ...options,
  } satisfies ScreenshotOptions;
}

/**
 * The options that capture the viewport, for a modal dialog whose backdrop
 * covers the whole page. The root element spans the whole document, and a
 * capture that is not full-page trims its clip to the viewport.
 */
export function getViewportCapture(
  page: Page,
  colorScheme: ColorScheme,
  item: string,
) {
  return getCapture(page.locator("html"), colorScheme, {
    item,
    clipMargin: 0,
  });
}

interface CapturePageParams {
  page: Page;
  visual: Visual;
  colorScheme: ColorScheme;
  item: string;
}

/** Captures each example card with an identity independent of its grid row. */
export async function capturePage({
  page,
  visual,
  colorScheme,
  item,
}: CapturePageParams) {
  const main = query(page).main();
  const boxes = main.locator(":scope > article");
  // One round trip reads the title and height of every card.
  const cards = await boxes.evaluateAll((nodes) =>
    nodes.map((node) => ({
      title:
        node
          .querySelector(
            ":scope > header :is(h1, h2, h3, h4, h5, h6, [role='heading'])",
          )
          ?.textContent?.trim() ?? "",
      height: node.getBoundingClientRect().height,
    })),
  );
  expect(cards.length).toBeGreaterThan(0);
  // Oversize pages fall back to a separate capture budget for each card.
  const extraCaptures = cards.length - 1;
  test.setTimeout(test.info().timeout + extraCaptures * CAPTURE_TIMEOUT);
  const regions: ScreenshotRegion[] = [];
  // Half the 16px grid gap keeps adjacent cards outside each crop.
  const clipMargin = 8;
  for (const [index, card] of cards.entries()) {
    expect(card.title).toBeTruthy();
    expect(card.height + clipMargin * 2).toBeLessThanOrEqual(
      MAX_CAPTURE_HEIGHT,
    );
    regions.push({ name: slugify(card.title), element: boxes.nth(index) });
  }
  await visual(
    getCapture(main, colorScheme, {
      item,
      regions,
      fullPage: true,
      clipMargin,
    }),
  );
}

/**
 * Captures a box centered in the viewport. A capture that is not full-page
 * clips to the viewport, and a click or a focus scrolls only as far as the
 * element it reaches. Not for a hover state: the scroll would move the box away
 * from the pointer.
 */
interface CaptureInViewParams extends ScreenshotOptions {
  visual: Visual;
  box: Locator;
  colorScheme: ColorScheme;
}

export async function captureInView({
  visual,
  box,
  colorScheme,
  ...options
}: CaptureInViewParams) {
  await box.evaluate((node) => {
    node.scrollIntoView({ block: "center" });
  });
  await visual(getCapture(box, colorScheme, options));
}

/**
 * Moves the pointer onto an element and waits until the engine matches `:hover`
 * on it, so the capture shows the hover state in every engine. Scrolling first
 * keeps the pointer move from scrolling, which WebKit would not follow with
 * `:hover`, and which resets Ariakit's hover intent.
 */
export async function hoverOver(
  element: Locator,
  position?: { x: number; y: number },
) {
  await element.scrollIntoViewIfNeeded();
  await element.hover({ position });
  await expectHovered(element);
}

/** Waits until the engine matches `:hover` on an element. */
export async function expectHovered(element: Locator) {
  await expect
    .poll(() => element.evaluate((node) => node.matches(":hover")))
    .toBe(true);
}

/**
 * Reads the alpha of an element's computed text color: the ink of a layer, or
 * of the text and icons that inherit it. An opaque color reads as 1.
 */
export function inkAlpha(element: Locator) {
  return element.evaluate((node) => {
    const color = getComputedStyle(node).color;
    // The ak-* colors serialize to the modern syntax, with the alpha after a
    // slash. A plain sRGB color serializes to the legacy form, where only
    // rgba() carries an alpha, as its fourth component.
    const modern = /\/\s*([\d.]+)\s*\)$/.exec(color)?.[1];
    const legacy = /^rgba\((?:[^,]+,){3}\s*([\d.]+)\s*\)$/.exec(color)?.[1];
    const alpha = modern ?? legacy;
    return alpha ? Number(alpha) : 1;
  });
}

/**
 * Measures how far the capitals of a text element sit above the center of its
 * parent box, such as a badge. No layout API reports where the capitals are, so
 * a probe as tall as them sits on the text baseline.
 */
export function getCapsOffset(text: Locator) {
  return text.evaluate((node) => {
    const box = node.parentElement;
    if (!box) {
      throw new Error("Missing parent box");
    }
    const probe = node.ownerDocument.createElement("span");
    probe.style.display = "inline-block";
    probe.style.height = "1cap";
    node.append(probe);
    const caps = probe.getBoundingClientRect();
    probe.remove();
    const rect = box.getBoundingClientRect();
    return rect.top + rect.height / 2 - (caps.top + caps.height / 2);
  });
}

/** Measures the height of the badge around a badge label. */
export function getBadgeHeight(label: Locator) {
  return label
    .locator("..")
    .evaluate((badge) => badge.getBoundingClientRect().height);
}

/** Waits until an element has focus that the engine shows as keyboard focus. */
export async function expectFocusVisible(element: Locator) {
  await expect(element).toBeFocused();
  await expect
    .poll(() => element.evaluate((node) => node.matches(":focus-visible")))
    .toBe(true);
}

/** Waits until the page matches a media query that the test emulates. */
export async function expectMedia(page: Page, mediaQuery: string) {
  await expect
    .poll(() => page.evaluate((media) => matchMedia(media).matches, mediaQuery))
    .toBe(true);
}

interface MoveToGapParams {
  page: Page;
  first: Locator;
  second: Locator;
  /**
   * The distance of the point from the first item, as a fraction of the gap,
   * more than 0.
   * @default 0.5
   */
  position?: number;
}

/**
 * Moves the pointer into the gap between two items of a group, in a column or
 * in a row, and returns that point. Engines can round a fractional point, so
 * the point moves to the next whole pixel away from the first item. It fails
 * when the items are less than 2px apart, so the pointer can't land on one of
 * them by accident.
 */
export async function moveToGap({
  page,
  first,
  second,
  position = 0.5,
}: MoveToGapParams) {
  await second.scrollIntoViewIfNeeded();
  const [a, b] = await Promise.all([first.boundingBox(), second.boundingBox()]);
  if (!a || !b) {
    throw new Error("An item has no box");
  }
  const columnGap = Math.max(b.y - a.y - a.height, a.y - b.y - b.height);
  const rowGap = Math.max(b.x - a.x - a.width, a.x - b.x - b.width);
  // The middle of the range that the two items share on the other axis.
  const x = (Math.max(a.x, b.x) + Math.min(a.x + a.width, b.x + b.width)) / 2;
  const y = (Math.max(a.y, b.y) + Math.min(a.y + a.height, b.y + b.height)) / 2;
  const inColumn = columnGap > rowGap;
  const gap = inColumn ? columnGap : rowGap;
  expect(gap).toBeGreaterThanOrEqual(2);
  const offset = gap * position;
  const point = inColumn
    ? {
        x,
        y:
          a.y <= b.y
            ? Math.ceil(a.y + a.height + offset)
            : Math.floor(a.y - offset),
      }
    : {
        x:
          a.x <= b.x
            ? Math.ceil(a.x + a.width + offset)
            : Math.floor(a.x - offset),
        y,
      };
  await page.mouse.move(point.x, point.y);
  return point;
}

/**
 * Moves real keyboard focus to an element. A Tab press, not a programmatic
 * focus, is what makes `:focus-visible` match in every engine, and stepping
 * back and forward returns to the element in each engine's own Tab order.
 */
export async function tabTo(page: Page, element: Locator) {
  await element.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
}

/**
 * Tabs into the example of a box. The box's More info button is the last stop
 * before the example, so a Tab from it moves to the example's first stop.
 */
export async function tabInto(page: Page, box: Locator) {
  await query(box).button("More info").focus();
  await page.keyboard.press("Tab");
}

/**
 * Counts the animations running on an overlay and its content. Ariakit renders
 * the backdrop of a dialog as the element right before it, so a dialog passes
 * `withBackdrop` to count the backdrop too.
 */
export function countAnimations(overlay: Locator, withBackdrop = false) {
  return overlay.evaluate((node, backdrop) => {
    const count = node.getAnimations({ subtree: true }).length;
    if (!backdrop) return count;
    const element = node.previousElementSibling;
    if (!element) return Number.NaN;
    return count + element.getAnimations().length;
  }, withBackdrop);
}

/**
 * Skips the current test in a browser without scroll-driven animations, where
 * the row buttons of a carousel and a tab strip never show. The styles test the
 * same condition with `@supports`. Firefox enables these animations from
 * version 159, and the Firefox build of Playwright 1.63 is version 155.
 */
export async function skipWithoutScrollAnimations(page: Page) {
  const supported = await page.evaluate(() =>
    CSS.supports("animation-timeline: scroll()"),
  );
  test.skip(!supported, "The row buttons need scroll-driven animations");
}

interface GetCoveredWidthParams {
  /** The element that scrolls. */
  viewport: Locator;
  item: Locator;
  /** The scroll buttons of the row, which can be hidden. */
  buttons: Locator[];
}

/**
 * Measures how much of an item in a carousel row lies under a visible scroll
 * button or the fade beside it. A hidden button has no fade beside it, such as
 * at the end of the row that it scrolls toward. Firefox reports fractional
 * positions, so the measure ignores one pixel.
 */
export async function getCoveredWidth({
  viewport,
  item,
  buttons,
}: GetCoveredWidthParams) {
  const fade = await viewport.evaluate((node) =>
    Number.parseFloat(
      getComputedStyle(node).getPropertyValue("--carousel-fade-size"),
    ),
  );
  const viewportBox = await viewport.boundingBox();
  const itemBox = await item.boundingBox();
  if (!viewportBox || !itemBox) return Number.NaN;
  const center = viewportBox.x + viewportBox.width / 2;
  let covered = 0;
  for (const button of buttons) {
    if (!(await button.isVisible())) continue;
    const box = await button.boundingBox();
    if (!box) continue;
    if (box.x + box.width / 2 < center) {
      covered += Math.max(0, box.x + box.width + fade - itemBox.x);
    } else {
      covered += Math.max(0, itemBox.x + itemBox.width - (box.x - fade));
    }
  }
  return Math.max(0, covered - 1);
}

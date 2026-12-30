import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { routePhotos } from "#app/test-utils/photos.ts";
import { withoutPlus } from "#app/test-utils/plus.ts";
import { flushFrames, gotoAndSettle } from "#app/test-utils/preview.ts";
import { getCard } from "./preview-card-panel.e2e-helper.ts";
import {
  COMBOBOX_GROUP_GUIDE,
  getExampleBox,
  getPreviewViewport,
  getViewportEdge,
  waitForArticle,
  waitForFrameHydration,
  waitForShownFrame,
  widenExample,
} from "./preview-cards.e2e-helper.ts";

// Frames without the Navigation API, such as WebKit frames, keep their own
// entries. Removing the API in Chrome frames runs the same code while Chrome
// still adds real frame history entries, so native traversals reach the frame.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (window.self === window.top) return;
    Object.defineProperty(window, "navigation", { value: undefined });
  });
});

// The frame shows the server HTML of the tabs before Next.js hydrates them, and
// a click on a tab link then loads a new document, which starts a new frame
// history. The card shows the frame after its load event, which in practice
// comes after hydration.
// https://github.com/ariakit/ariakit/issues/8330
async function gotoNextjsCard(page: Page) {
  const title = "Tabs with the Next.js App Router";
  await gotoAndSettle(page, "/react/recipes/tabs/");
  await page.locator(`iframe[title="${title}"]`).scrollIntoViewIfNeeded();
  const iframe = await waitForShownFrame(page, title);
  return iframe.contentFrame();
}

test("Next.js preview cards stay in sync after the browser moves their frame", async ({
  page,
}) => {
  const frame = await gotoNextjsCard(page);

  const card = page.getByRole("region", {
    name: "Tabs with the Next.js App Router",
  });
  const address = card.getByRole("textbox", { name: "Address" });

  await frame.getByRole("tab", { name: "styles.css" }).click();
  await expect(address).toHaveValue("/tabs/nextjs/styles");
  await expect(card.getByRole("button", { name: "Back" })).toBeEnabled();

  // This is the traversal of the browser back button, which page.goBack()
  // cannot run because it waits for the top-level page to navigate.
  await frame.locator("body").evaluate(() => history.back());
  await expect(address).toHaveValue("/tabs/nextjs");
  await expect(
    frame.getByRole("tabpanel", { name: "index.html" }),
  ).toBeVisible();
  await expect(card.getByRole("button", { name: "Back" })).toBeDisabled();
  await expect(card.getByRole("button", { name: "Forward" })).toBeDisabled();
  await expect(page).toHaveURL(/\/react\/recipes\/tabs\/$/);
});

test("Next.js preview cards keep their history after fragment links", async ({
  page,
}) => {
  const frame = await gotoNextjsCard(page);

  const card = page.getByRole("region", {
    name: "Tabs with the Next.js App Router",
  });
  const address = card.getByRole("textbox", { name: "Address" });

  await frame.getByRole("tab", { name: "styles.css" }).click();
  await expect(address).toHaveValue("/tabs/nextjs/styles");

  // The example has no fragment links, which fire popstate like a traversal.
  await frame.locator("body").evaluate((body) => {
    const link = document.createElement("a");
    link.href = "#posts";
    link.textContent = "Skip to posts";
    body.prepend(link);
  });
  await frame.getByRole("link", { name: "Skip to posts" }).click();
  await expect(address).toHaveValue("/tabs/nextjs/styles#posts");
  await expect(card.getByRole("button", { name: "Back" })).toBeEnabled();

  await card.getByRole("button", { name: "Back" }).click();
  await expect(address).toHaveValue("/tabs/nextjs");
  await expect(
    frame.getByRole("tabpanel", { name: "index.html" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/react\/recipes\/tabs\/$/);
});

test("inline preview cards reload their example from its initial state", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/skeleton/");
  const card = page.getByRole("region", { name: "Timing" });
  // The bar of the card has a status of its own.
  const status = card.locator("[data-preview-stage]").getByRole("status");
  await card.getByRole("radio", { name: "Medium" }).scrollIntoViewIfNeeded();
  // The server HTML only shows the loading status, so the loaded status means
  // the example hydrated.
  await expect(status).toHaveText("Contact loaded");
  await card.getByRole("radio", { name: "Slow" }).click();
  await expect(card.getByRole("radio", { name: "Slow" })).toBeChecked();
  await expect(status).toHaveText("Loading contact");

  await card.getByRole("button", { name: "Reload preview" }).click();
  await expect(card.getByRole("radio", { name: "Medium" })).toBeChecked();
  await expect(
    card.getByRole("button", { name: "Reload preview" }),
  ).toBeFocused();
  await expect(status).toHaveText("Contact loaded");
});

test("browser preview cards keep the reload button in their navigation", async ({
  page,
}) => {
  await gotoNextjsCard(page);
  const card = page.getByRole("region", {
    name: "Tabs with the Next.js App Router",
  });
  await expect(
    card.getByRole("button", { name: "Reload", exact: true }),
  ).toBeVisible();
  await expect(
    card.getByRole("button", { name: "Reload preview" }),
  ).toHaveCount(0);
});

interface Point {
  x: number;
  y: number;
}

// Playwright sends each wheel event when the previous one is done, so their
// timing varies. Chrome takes the time of each event from the DevTools
// Protocol, which sets how the preview groups events into gestures.
async function openWheel(page: Page, point: Point) {
  const session = await page.context().newCDPSession(page);
  return {
    send: (deltaX: number, deltaY: number, timestamp: number) =>
      session.send("Input.dispatchMouseEvent", {
        type: "mouseWheel",
        ...point,
        deltaX,
        deltaY,
        timestamp,
      }),
    [Symbol.asyncDispose]: () => session.detach(),
  };
}

// The first event of a gesture scrolls the docs page, so the next events land
// further down in the preview, which must still be under the point.
function isUnderPoint(target: Locator, { x, y }: Point) {
  return target.evaluate(
    (element, point) => {
      const hit = element.ownerDocument.elementFromPoint(point.x, point.y);
      return !!hit && element.contains(hit);
    },
    { x, y },
  );
}

test("inline previews judge the direction of a whole wheel gesture", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await gotoAndSettle(page, "/react/recipes/skeleton/");
  const article = page.getByRole("region", { name: "Paragraph Lines" });
  await waitForArticle(article);
  const handle = article.getByRole("separator", {
    name: "Resize preview",
    includeHidden: true,
  });
  const viewportId = await handle.getAttribute("aria-controls");
  const viewport = page.locator(`[id="${viewportId}"]`);
  await widenExample(viewport);
  await expect
    .poll(() => viewport.evaluate((el) => el.scrollWidth > el.clientWidth))
    .toBe(true);
  await viewport.evaluate((element) => element.scrollIntoView());
  const box = await viewport.boundingBox();
  if (!box) throw new Error("The viewport has no bounding box.");
  const point = { x: box.x + 24, y: box.y + 120 };
  const getPageScroll = () => page.evaluate(() => window.scrollY);
  const getScrollLeft = () => viewport.evaluate((el) => el.scrollLeft);
  const inactiveEdge = await getViewportEdge(viewport);
  await using wheel = await openWheel(page, point);
  const start = Date.now() / 1000;

  // A sideways event 16ms into a vertical gesture belongs to it, so the gesture
  // still scrolls the docs page.
  const pageScroll = await getPageScroll();
  await wheel.send(0, 100, start);
  await expect.poll(getPageScroll).toBeGreaterThan(pageScroll);
  expect(await isUnderPoint(viewport, point)).toBe(true);
  await wheel.send(20, 0, start + 0.016);
  // The card would show an activation on the next frame, which no state reports
  // before it.
  await flushFrames(page);
  expect(await getScrollLeft()).toBe(0);
  expect(await getViewportEdge(viewport)).toBe(inactiveEdge);

  // The same event after the gesture ended starts a horizontal gesture.
  await wheel.send(20, 0, start + 0.4);
  await expect.poll(getScrollLeft).toBeGreaterThan(0);
  await expect.poll(() => getViewportEdge(viewport)).not.toBe(inactiveEdge);
});

test("preview card frames judge the direction of a whole wheel gesture", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/combobox-group/");
  const iframe = page.locator('iframe[title="Combobox Group"]');
  const frame = await waitForFrameHydration(iframe);
  // The card activates the frame for the page, so it waits for the card to
  // hydrate too, which can come after the frame.
  await waitForShownFrame(page, "Combobox Group");
  const html = frame.locator("html");
  await widenExample(frame.locator("body"));
  await expect
    .poll(() => html.evaluate((el) => el.scrollWidth > el.clientWidth))
    .toBe(true);
  await iframe.scrollIntoViewIfNeeded();
  const box = await iframe.boundingBox();
  if (!box) throw new Error("The frame has no bounding box.");
  // The popup contains its overscroll, so the wheel starts above it.
  const point = { x: box.x + box.width / 2, y: box.y + 16 };
  const getPageScroll = () => page.evaluate(() => window.scrollY);
  const getScrollLeft = () => html.evaluate((el) => el.scrollLeft);
  await using wheel = await openWheel(page, point);
  const start = Date.now() / 1000;

  // A sideways event 16ms into a vertical gesture belongs to it, so the gesture
  // still scrolls the docs page.
  const pageScroll = await getPageScroll();
  await wheel.send(0, 100, start);
  await expect.poll(getPageScroll).toBeGreaterThan(pageScroll);
  expect(await isUnderPoint(iframe, point)).toBe(true);
  await wheel.send(20, 0, start + 0.016);
  // The card would activate the frame with messages between the documents,
  // which no state reports until the frame becomes active.
  await flushFrames(page);
  expect(await getScrollLeft()).toBe(0);
  await expect(html).not.toHaveAttribute("data-preview-active", "");

  // The same event after the gesture ended starts a horizontal gesture.
  await wheel.send(20, 0, start + 0.4);
  await expect.poll(getScrollLeft).toBeGreaterThan(0);
  await expect(html).toHaveAttribute("data-preview-active", "");
});

/**
 * Returns how much wider the stage of the inline example in a card is than the
 * card, from one layout. The stage holds the example viewport and its resize
 * handle. A card that renders its example in a frame has no inline viewport.
 */
function getStageOverflow(card: Locator) {
  return card.evaluate((element) => {
    const stage = element
      .querySelector("[data-preview-inline]")
      ?.closest("[data-preview-stage]");
    if (!stage) return Number.NaN;
    const cardWidth = element.getBoundingClientRect().width;
    return stage.getBoundingClientRect().width - cardWidth;
  });
}

interface StageRecording {
  /**
   * The states of the stage at the start of each frame, without repeats:
   * `pixels` with the last width of its card in pixels, `stale` with another
   * width in pixels, `shell` without a width in pixels, so that it follows the
   * layouts of the page shell, `hidden`, or `none` when the card has no stage.
   */
  states: string;
  /** How many times the width of the card changed. */
  resizes: number;
}

/**
 * Records the stage of the inline example in a card at the start of each frame,
 * before the layout of the frame, from the first frame after the call. The
 * width of the card comes from a ResizeObserver, like the width that the page
 * gives the stage, so the recording takes no layout of its own.
 */
async function recordStage(card: Locator) {
  const recorder = await card.evaluateHandle(async (card) => {
    const stage = card.querySelector<HTMLElement>(
      ":scope > [data-preview-stage]",
    );
    const states: string[] = [];
    let cardWidth: number | undefined;
    let resizes = 0;
    let frame = 0;
    const getState = () => {
      if (!stage) return "none";
      if (cardWidth == null) return "none";
      if (stage.style.display === "none") return "hidden";
      if (!stage.style.width.endsWith("px")) return "shell";
      // Chrome keeps six significant digits of a length in a style.
      const width = Number.parseFloat(stage.style.width);
      if (Math.abs(width - cardWidth) < 0.01) return "pixels";
      return "stale";
    };
    const record = () => {
      // This callback comes before the animation frame callbacks that the page
      // asks for after the previous frame.
      frame = requestAnimationFrame(record);
      const state = getState();
      if (states.at(-1) === state) return;
      states.push(state);
    };
    const { promise: observed, resolve } = Promise.withResolvers<void>();
    // The page observes the card too, and its observer sets the width of the
    // stage in the same step as this one, after the layout of each frame.
    const observer = new ResizeObserver(([entry]) => {
      const width = entry?.contentBoxSize[0]?.inlineSize;
      if (width == null) return;
      if (cardWidth == null) {
        frame = requestAnimationFrame(record);
        resolve();
      } else if (width !== cardWidth) {
        resizes++;
      }
      cardWidth = width;
    });
    observer.observe(card);
    await observed;
    const read = (): StageRecording => ({ states: states.join(" "), resizes });
    return {
      read,
      stop: () => {
        cancelAnimationFrame(frame);
        observer.disconnect();
        return read();
      },
    };
  });
  return {
    read: () => recorder.evaluate((recorder) => recorder.read()),
    stop: () => recorder.evaluate((recorder) => recorder.stop()),
  };
}

// Each of these examples has a size container that follows its card. While
// Chrome sizes the rows of the row subgrid of the page shell, it lays out the
// content again at other widths, so the query of the container flipped on each
// of these layouts, and the nested grids of the card multiplied them. One
// layout of a sidebar fold took up to 4 seconds, and the first layouts of the
// page stalled the same way. The `id` is the id of the gallery tile.
// https://issues.chromium.org/issues/578117951
// https://github.com/ariakit/ariakit/issues/8122
const containerExamples = [
  {
    path: "/react/recipes/tooltip/",
    id: "responsive",
    title: "Collapsing Labels",
    plus: true,
  },
  { path: "/react/recipes/text-field/", id: "horizontal", title: "Horizontal" },
  {
    path: "/react/recipes/carousel/",
    id: "multiple-slides",
    title: "Multiple Slides per View",
  },
];

// The duration of a layout depends on the runner, so this test checks what
// prevents the stall: at the start of each frame of a fold, before its layout,
// the stage keeps the width of its card in pixels, which follows the card from
// the frame before.
for (const { path, title, plus } of containerExamples) {
  test(`inline preview cards keep sidebar folds from stalling the layout on ${path}`, async ({
    page,
  }) => {
    if (plus) {
      test.skip(...withoutPlus);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoAndSettle(page, path);
    const navigationToggle = page.getByRole("button", {
      name: "Toggle navigation",
    });
    const themeToggle = page.getByRole("button", {
      name: "Theme",
      exact: true,
    });
    const tile = page.getByRole("region", { name: title });
    const card = tile.locator("[data-preview-card]");
    // The stage of the example gets a width in pixels, which must follow its
    // tile.
    const expectStageToFillTile = () =>
      expect.poll(() => getStageOverflow(card)).toBeCloseTo(0, 1);
    await expectStageToFillTile();
    const fold = async (toggle: Locator, folded: () => Promise<void>) => {
      const recording = await recordStage(card);
      await toggle.click();
      await folded();
      await expectStageToFillTile();
      // The fold must resize the card while the recording runs, or the
      // recording checks nothing. The observer reports a size only in the
      // rendering steps of a frame, which can come after the checks above see
      // the fold end.
      const getResizes = async () => (await recording.read()).resizes;
      await expect.poll(getResizes).toBeGreaterThan(0);
      const { states } = await recording.stop();
      expect(states).toBe("pixels");
    };
    // A closed sidebar leaves the accessibility tree when its fold ends, and an
    // open one reaches its width.
    await fold(navigationToggle, () =>
      expect(page.getByRole("navigation", { name: "Site" })).toBeHidden(),
    );
    await fold(navigationToggle, () =>
      expect(
        page.getByRole("navigation", { name: "Site" }).locator(".."),
      ).toHaveCSS("width", "256px"),
    );
    await fold(themeToggle, () =>
      expect(
        page.getByRole("complementary", { name: "Theme" }).locator(".."),
      ).toHaveCSS("width", "320px"),
    );
    await fold(themeToggle, () =>
      expect(page.getByRole("complementary", { name: "Theme" })).toBeHidden(),
    );
  });
}

/**
 * Records the stage of the inline example in the gallery tile with the given id
 * at the start of each frame, before the layout of the frame, once a size
 * container of the example has parsed: `hidden`, with a width in `pixels`, or
 * following the `shell`. Also records the width of the stage in the first
 * layout that shows it, and the stage on each `astro:after-swap` event, or
 * `none` on a page without it.
 */
function recordContainerStage(page: Page, id: string) {
  return page.addInitScript((id) => {
    const data: Record<string, string> = {};
    const getStage = () =>
      document.querySelector<HTMLElement>(`[id="${id}"] [data-preview-stage]`);
    const getState = (stage: HTMLElement) => {
      if (stage.style.display === "none") return "hidden";
      if (stage.style.width.endsWith("px")) return "pixels";
      return "shell";
    };
    // A style component of the example can make the size container, so no
    // class in the example names it. Computing these styles can lay out the
    // page, but the stage is hidden when its size container parses.
    const hasSizeContainer = (stage: HTMLElement) => {
      for (const element of stage.querySelectorAll("*")) {
        if (getComputedStyle(element).containerType.includes("size")) {
          return true;
        }
      }
      return false;
    };
    // The client router scrolls the next page before this event, and the scroll
    // lays out the example as it is then.
    document.addEventListener("astro:after-swap", () => {
      const stage = getStage();
      data.stageAtSwap = stage ? getState(stage) : "none";
    });
    let stage: HTMLElement | null = null;
    let states: string[] = [];
    const observer = new ResizeObserver(([entry]) => {
      const width = entry?.contentBoxSize[0]?.inlineSize;
      if (!width) return;
      data.stageFirstWidth = String(width);
      observer.disconnect();
    });
    const record = () => {
      // This callback comes before the animation frame callbacks that the page
      // asks for after the previous frame.
      requestAnimationFrame(record);
      const current = getStage();
      if (current && current !== stage && hasSizeContainer(current)) {
        stage = current;
        states = [];
        delete data.stageFirstWidth;
        observer.disconnect();
        observer.observe(stage);
      }
      if (stage) {
        const state = getState(stage);
        if (states.at(-1) !== state) {
          states.push(state);
        }
        data.stageStates = states.join(" ");
      }
      // The client router replaces the attributes of the root element, so
      // they're written again. The script runs before the root parses.
      const root = document.documentElement;
      for (const [key, value] of Object.entries(data)) {
        if (root.dataset[key] === value) continue;
        root.dataset[key] = value;
      }
    };
    requestAnimationFrame(record);
  }, id);
}

/**
 * Expects the stage of the inline example in the gallery tile with the given id
 * to have the width of its card in pixels in its first layout, after the given
 * states at the start of each frame since a size container of the example
 * parsed.
 */
async function expectStageWidth(page: Page, id: string, states: string) {
  const root = page.locator("html");
  const card = page.locator(`[id="${id}"] [data-preview-card]`);
  await expect(root).toHaveAttribute("data-stage-states", states);
  await expect.poll(() => getStageOverflow(card)).toBeCloseTo(0, 1);
  const stageWidth = await card
    .locator("[data-preview-stage]")
    .evaluate((element) => element.getBoundingClientRect().width);
  await expect(root).toHaveAttribute("data-stage-first-width", /\d/);
  const firstWidth = await root.getAttribute("data-stage-first-width");
  expect(Number(firstWidth)).toBeCloseTo(stageWidth, 1);
}

// The width in pixels of these examples came after the first layouts of the
// page, which stalled like the sidebar folds above before the first paint. The
// duration of a layout depends on the runner, so these tests check what
// prevents the stall: no layout since the example parsed lays it out at the
// width of the shell. A width from an observer comes after a layout and counts
// as a layout shift, so the first layout that shows the example must also give
// it the width of its card.
for (const { path, id, plus } of containerExamples) {
  test(`inline preview cards give size containers their widths before the first layout on ${path}`, async ({
    page,
  }) => {
    if (plus) {
      test.skip(...withoutPlus);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await recordContainerStage(page, id);
    await gotoAndSettle(page, path);
    await expectStageWidth(page, id, "hidden pixels");
  });
}

// The client router swaps in the next page and scrolls it before the page
// script hears of it. Back restores the place on the page, which takes a layout
// of the page, unlike a scroll to the top.
test("inline preview cards give size containers their widths before the client router lays out the page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await recordContainerStage(page, "horizontal");
  await gotoAndSettle(page, "/react/recipes/avatar/");
  const root = page.locator("html");
  const navigation = page.getByRole("navigation", { name: "Site" });
  await navigation.getByRole("link", { name: "Text Field" }).click();
  await expect(page).toHaveURL(/\/react\/recipes\/text-field\/$/);
  await expect(root).toHaveAttribute("data-stage-at-swap", "pixels");
  await expectStageWidth(page, "horizontal", "pixels");

  const tile = page.getByRole("region", {
    name: "Horizontal",
  });
  await tile.scrollIntoViewIfNeeded();
  const getScrollY = () => page.evaluate(() => window.scrollY);
  await expect.poll(getScrollY).toBeGreaterThan(0);
  await navigation.getByRole("link", { name: "Avatar" }).click();
  await expect(page).toHaveURL(/\/react\/recipes\/avatar\/$/);
  await expect(root).toHaveAttribute("data-stage-at-swap", "none");
  await page.goBack();
  await expect(page).toHaveURL(/\/react\/recipes\/text-field\/$/);
  await expect(root).toHaveAttribute("data-stage-at-swap", "pixels");
  await expect.poll(getScrollY).toBeGreaterThan(0);
  await expectStageWidth(page, "horizontal", "pixels");
});

// A page without preview cards doesn't load their page script. After a reload
// of the home page, Back takes the client router to a page with cards and to
// its place on that page, before the page script of the cards runs.
// https://github.com/ariakit/ariakit/pull/8791#discussion_r4899621098
test("inline preview cards give size containers their widths when the client router comes from a page without cards", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await recordContainerStage(page, "horizontal");
  await gotoAndSettle(page, "/react/recipes/text-field/");
  const root = page.locator("html");
  const tile = page.getByRole("region", {
    name: "Horizontal",
  });
  await tile.scrollIntoViewIfNeeded();
  const getScrollY = () => page.evaluate(() => window.scrollY);
  await expect.poll(getScrollY).toBeGreaterThan(0);
  await page.getByRole("link", { name: "Ariakit" }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/");
  await page.reload();
  await expect(root).not.toHaveAttribute("data-stage-at-swap");
  await page.goBack();
  await expect(page).toHaveURL(/\/react\/recipes\/text-field\/$/);
  await expect(root).toHaveAttribute("data-stage-at-swap", "pixels");
  await expect.poll(getScrollY).toBeGreaterThan(0);
  await expectStageWidth(page, "horizontal", "pixels");
});

// A card near the height of its row grows to the row, with calc-size(), which
// only Chrome supports. The example stays in place when it grows in its card
// and when the other card in its row grows.
test("inline preview cards keep their examples in place when heights change", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAndSettle(page, "/react/recipes/text-field/");
  const slots = page.getByRole("region", { name: "Slots" });
  const composer = page.getByRole("region", { name: "Auto-Growing Textarea" });
  await composer.scrollIntoViewIfNeeded();
  // Astro removes the ssr attribute once the island hydrates, and the composer
  // doesn't send messages before that.
  await expect(slots.locator("astro-island[ssr]")).toHaveCount(0);
  await expect(composer.locator("astro-island[ssr]")).toHaveCount(0);
  const messages = composer.getByRole("list", { name: "Messages" });
  const send = async (count: number) => {
    const input = composer.getByRole("textbox", { name: "Message" });
    for (let i = 0; i < count; i++) {
      const sent = await messages.getByRole("listitem").count();
      await input.fill("A new message");
      await input.press("Enter");
      await expect(messages.getByRole("listitem")).toHaveCount(sent + 1);
    }
  };
  // The region stretches to its row, and the card in it can grow to the row.
  // The element is in the example, so it moves with the example. The card comes
  // before the cell of the code of the tile.
  const measure = async (article: Locator, element: Locator) => {
    const card = await article.locator(":scope > :first-child").boundingBox();
    const box = await element.boundingBox();
    if (!card || !box) throw new Error("The card or the element has no box");
    return { card: card.height, height: box.height, offset: box.y - card.y };
  };
  const getComposer = () => measure(composer, messages);
  const getSlots = () =>
    measure(slots, slots.getByRole("textbox", { name: "Email" }));

  // The new messages bring the composer card to the height of the row, which
  // the Slots card sets.
  await send(5);
  const slotsStart = await getSlots();
  await expect
    .poll(async () => (await getComposer()).card)
    .toBe(slotsStart.card);

  // The next message makes the example taller, and its card stays at the height
  // of the row.
  const composerStart = await getComposer();
  await send(1);
  await expect
    .poll(async () => (await getComposer()).height)
    .toBeGreaterThan(composerStart.height);
  expect((await getComposer()).card).toBe(composerStart.card);
  expect((await getComposer()).offset).toBe(composerStart.offset);

  // More messages make the row taller than the Slots example, and its card
  // grows too.
  await send(3);
  await expect
    .poll(async () => (await getSlots()).card)
    .toBeGreaterThan(slotsStart.card);
  expect((await getSlots()).offset).toBe(slotsStart.offset);
});

// The Scrolling Tab Strip card grows toward the taller card next to it, with
// calc-size(), which only Chrome supports. Its short example stays centered
// within the minimum height of the card, where it would be in a shorter row.
test("inline preview cards center short examples within the minimum height", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1512, height: 900 });
  await gotoAndSettle(page, "/react/recipes/tabs/");
  const article = page.getByRole("region", { name: "Scrolling Tab Strip" });
  await article.scrollIntoViewIfNeeded();
  // Astro removes the ssr attribute once the island hydrates, and the tab strip
  // can change its layout then.
  await expect(article.locator("astro-island[ssr]")).toHaveCount(0);
  const viewport = await getPreviewViewport(article);
  const minHeight = await viewport.evaluate((element) =>
    Number.parseFloat(getComputedStyle(element).minHeight),
  );
  await expect
    .poll(async () => (await viewport.boundingBox())?.height)
    .toBeGreaterThan(minHeight);
  // The viewport padding is the same above and below the example, so the
  // example is centered within the minimum height when its gaps match there.
  const example = await getExampleBox(viewport);
  expect(example.top).toBeCloseTo((minHeight - example.height) / 2, 0);
});

// The height of a frame viewport and its minimum height, and the box of an
// element in it, from the top of the viewport.
async function measureInViewport(viewport: Locator, element: Locator) {
  const area = await viewport.boundingBox();
  const box = await element.boundingBox();
  if (!area || !box) throw new Error("The viewport or the element has no box");
  const minHeight = await viewport.evaluate((element) =>
    Number.parseFloat(getComputedStyle(element).minHeight),
  );
  return {
    viewport: area.height,
    minHeight,
    height: box.height,
    top: box.y - area.y,
    center: box.y - area.y + box.height / 2,
  };
}

// The Tooltip tile is as tall as its column is wide, so its viewport is taller
// than its minimum height. Its frame fills the tile below the bar, and its page
// centers the example there, like an inline example in a tile of the same
// height.
test("preview card frames fill their tile, past the minimum height", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1512, height: 900 });
  await gotoAndSettle(page, "/react/recipes/tooltip/");
  const title = "Tooltip";
  const article = page.getByRole("region", { name: title });
  await article.scrollIntoViewIfNeeded();
  const iframe = await waitForShownFrame(page, title);
  const viewport = await getPreviewViewport(article);
  const frame = await measureInViewport(viewport, iframe);
  expect(frame.viewport).toBeGreaterThan(frame.minHeight);
  expect(frame.height).toBeCloseTo(frame.viewport, 0);
  expect(frame.top).toBeCloseTo(0, 0);
});

// While the Tooltip page loads, its tile is already as tall as its column is
// wide, so its viewport is taller than its minimum height. The loader shows
// where the page will center the example, in the middle of the frame, which
// fills the tile.
test("preview card frames show their loader where their page centers the example", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1512, height: 900 });
  // Holding the document of the frame keeps the card loading.
  const { promise: released, resolve: release } = Promise.withResolvers();
  await page.route("**/react/previews/tooltip/", async (route) => {
    await released;
    await route.continue();
  });
  await routePhotos(page);
  await page.goto("/react/recipes/tooltip/", { waitUntil: "commit" });
  const title = "Tooltip";
  const article = page.getByRole("region", { name: title });
  await article.scrollIntoViewIfNeeded();
  const iframe = page.locator(`iframe[title="${title}"]`);
  await expect(iframe.locator("xpath=..")).toHaveAttribute("aria-busy", "true");
  const viewport = await getPreviewViewport(article);
  await expect
    .poll(async () => {
      const { viewport: height, minHeight } = await measureInViewport(
        viewport,
        iframe,
      );
      return height - minHeight;
    })
    .toBeGreaterThan(0);
  // The loader draws the only graphics in the viewport, as the page in the
  // frame is another document. Its first graphic is the symbol, which doesn't
  // turn like the dot over it.
  const symbol = viewport.locator("svg").first();
  const loader = await measureInViewport(viewport, symbol);
  const frame = await measureInViewport(viewport, iframe);
  expect(loader.center).toBeCloseTo(frame.center, 0);
  release(undefined);
});

// Returns whether the loader of a preview card frame shows, which lies next to
// the frame in the same grid cell.
function isLoaderShown(viewport: Element) {
  const loader = viewport.lastElementChild;
  if (!loader) return false;
  return getComputedStyle(loader).display !== "none";
}

test("preview card frames show their loader at once while their first page loads", async ({
  page,
}) => {
  // Holding the document of the frame keeps the card loading.
  const { promise: released, resolve: release } = Promise.withResolvers();
  await page.route("**/react/previews/app-shell/", async (route) => {
    await released;
    await route.continue();
  });
  await routePhotos(page);
  await page.goto("/react/recipes/app-shell/", { waitUntil: "commit" });
  const iframe = page.locator('iframe[title="App Shell"]');
  const viewport = iframe.locator("xpath=..");
  // The server renders the card with its loader, which shows from the first
  // paint, before the card hydrates. A loader that waited would hide until some
  // time after the card hydrates.
  await viewport.waitFor({ state: "attached" });
  expect(await viewport.evaluate(isLoaderShown)).toBe(true);
  await expect(viewport).toHaveAttribute("aria-busy", "true");
  release(undefined);
  await waitForShownFrame(page, "App Shell");
});

test("preview card frames show their loader on a reload once the page takes a while", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/app-shell/");
  const iframe = await waitForShownFrame(page, "App Shell");
  const viewport = iframe.locator("xpath=..");
  const frame = await iframe
    .elementHandle()
    .then((element) => element?.contentFrame());
  // Holding the scripts and fonts of the reloaded page delays its load event,
  // so the page stays in the state that its embed script reports while it
  // parses.
  const { promise: released, resolve: release } = Promise.withResolvers();
  // The first route of a page clears the memory cache of the browser. Without
  // that, the reloaded page gets its scripts from there and never waits. The
  // page already has a route for its photos, so that one goes and comes back.
  await page.unrouteAll();
  await page.route("**/*", async (route) => {
    const request = route.request();
    const type = request.resourceType();
    if (request.frame() === frame && (type === "script" || type === "font")) {
      await released;
    }
    await route.continue();
  });
  await routePhotos(page);
  // The page measures the time from the busy state to the loader, since a test
  // that checks in between can be late on a busy machine.
  const loaderDelay = viewport.evaluate(
    (element) =>
      new Promise<number>((resolve) => {
        let busyTime = 0;
        const observer = new MutationObserver(() => {
          if (element.getAttribute("aria-busy") === "true") {
            busyTime ||= performance.now();
          }
          if (!busyTime) return;
          // The loader lies next to the frame, in the same grid cell.
          const loader = element.lastElementChild;
          if (!loader) return;
          if (getComputedStyle(loader).display === "none") return;
          observer.disconnect();
          resolve(performance.now() - busyTime);
        });
        observer.observe(element, { attributes: true });
      }),
  );
  await page
    .getByRole("region", { name: "App Shell" })
    .getByRole("button", { name: "Reload preview" })
    .click();
  // The card is busy and hides the frame at once, but shows the loader only
  // once the page takes 300ms. A timer never fires early.
  await expect(viewport).toHaveAttribute("aria-busy", "true");
  await expect(iframe).toHaveCSS("opacity", "0");
  expect(await loaderDelay).toBeGreaterThanOrEqual(250);
  release(undefined);
  await waitForShownFrame(page, "App Shell");
  // A loader that shows stays for 200ms, so it can outlast the busy state.
  await expect.poll(() => viewport.evaluate(isLoaderShown)).toBe(false);
});

test("a preview card without room to resize fills the card once it's wider", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await gotoAndSettle(page, COMBOBOX_GROUP_GUIDE);
  const region = await getCard(page, "Combobox Group");
  const handle = region.getByRole("separator", { name: "Resize preview" });
  // The full width is less than the narrowest width that the handle sets.
  await expect(handle).toHaveAttribute("aria-valuemax", "318");
  await handle.scrollIntoViewIfNeeded();
  const box = await handle.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(box.x - 60, y, { steps: 4 });
  await page.mouse.up();

  await page.setViewportSize({ width: 800, height: 900 });
  await expect(handle).not.toHaveAttribute("aria-valuemax", "318");
  // The sidebar changes the width of the card as it opens, so one read compares
  // the width that the handle reports and the drawn width with the full width.
  const getMissingWidths = () =>
    handle.evaluate((element) => {
      const viewportId = element.getAttribute("aria-controls") ?? "";
      const viewport = element.ownerDocument.getElementById(viewportId);
      const fullWidth = Number(element.getAttribute("aria-valuemax"));
      const reportedWidth = Number(element.getAttribute("aria-valuenow"));
      const drawnWidth = Math.floor(
        viewport?.getBoundingClientRect().width ?? 0,
      );
      return {
        reported: fullWidth - reportedWidth,
        drawn: fullWidth - drawnWidth,
      };
    });
  await expect.poll(getMissingWidths).toEqual({ reported: 0, drawn: 0 });
});

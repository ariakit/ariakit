import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { routePhotos } from "#app/test-utils/photos.ts";
import { withoutPlus } from "#app/test-utils/plus.ts";
import { flushFrames, gotoAndSettle } from "#app/test-utils/preview.ts";
import { openContents } from "./contents.e2e-helper.ts";
import {
  getCard,
  getCode,
  getCodeButton,
  getPanelCode,
} from "./preview-card-panel.e2e-helper.ts";
import {
  GROUPED_OPTIONS_GUIDE,
  getExampleBox,
  getPreviewViewport,
  getViewportEdge,
  hasBrandEdge,
  routeExampleModules,
  waitForArticle,
  waitForFrameHydration,
  waitForShownFrame,
  widenExample,
} from "./preview-cards.e2e-helper.ts";

// The card shows the frame once the popup of its example has opened and the
// frame has scrolled to it, so the frame does not show the closed combobox and
// then jump. A retrying assertion would also pass if the popup opened after the
// card showed the frame, so this samples the combobox state and the frame
// scroll on each frame until the card shows the frame.
async function getRevealedComboboxState(page: Page) {
  const revealed = await page.waitForFunction(
    () => {
      const iframe = document.querySelector<HTMLIFrameElement>(
        'iframe[title="Grouped Options"]',
      );
      const viewport = iframe?.parentElement;
      if (viewport?.getAttribute("aria-busy") !== "false") {
        // The card is below the first ones, and it loads its frame once it
        // comes near the window.
        iframe?.scrollIntoView();
        return null;
      }
      const doc = iframe?.contentDocument;
      const combobox = doc?.querySelector("[role=combobox]");
      return {
        hydrated: doc?.documentElement.hasAttribute("data-preview-hydrated"),
        expanded: combobox?.getAttribute("aria-expanded"),
        scrollTop: doc?.documentElement.scrollTop,
      };
    },
    null,
    { polling: "raf" },
  );
  const state = await revealed.jsonValue();
  if (!state) throw new Error("The card did not show the frame");
  return state;
}

function getRect(locator: Locator) {
  return locator.evaluate((element) => {
    const { top, bottom, width, height } = element.getBoundingClientRect();
    return { top, bottom, width, height };
  });
}

// An example can use these elements, which the browser closes with an Escape
// that the page doesn't prevent.
async function addNativePopups(container: Locator) {
  await container.evaluate((element) => {
    const doc = element.ownerDocument;
    const dialog = doc.createElement("dialog");
    dialog.textContent = "Native dialog";
    const popover = doc.createElement("div");
    popover.popover = "auto";
    popover.textContent = "Native popover";
    element.append(dialog, popover);
  });
  const dialog = container.locator("dialog");
  const popover = container.locator("[popover]");
  const showDialog = () => {
    return dialog.evaluate((element) => {
      if (!(element instanceof HTMLDialogElement)) throw new Error("No dialog");
      element.showModal();
    });
  };
  const showPopover = () => {
    return popover.evaluate((element) => {
      if (!(element instanceof HTMLElement)) throw new Error("No popover");
      element.showPopover();
    });
  };
  return { dialog, popover, showDialog, showPopover };
}

test("a combobox with groups works in the frame of its preview card", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/combobox/");

  const rooms = await waitForFrameHydration(
    page.locator('iframe[title="Grouped Options"]'),
  );
  const room = rooms.getByRole("combobox", { name: "Room" });
  await room.fill("orch");
  await expect(
    rooms.getByRole("group", { name: "Free for 6 people" }),
  ).toBeVisible();
  const orchard = rooms.getByRole("option", { name: /Orchard/ });
  await expect(orchard).toContainText("Floor 3");
  await orchard.click();
  await expect(room).toHaveValue("Orchard");
  await expect(rooms.getByRole("listbox")).not.toBeVisible();
  await room.fill("No matching room");
  await expect(rooms.getByRole("status")).toHaveText("No rooms found");
  await expect(rooms.getByRole("option")).toHaveCount(0);
});

test("a combobox with links works in the frame of its preview card", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/combobox/");

  const help = await waitForFrameHydration(
    page.locator('iframe[title="Links with Highlighted Matches"]'),
  );
  await help
    .getByRole("combobox", { name: "How can we help?" })
    .fill("invoice");
  await help.getByRole("option", { name: /Find your past invoices/ }).click();
  await expect(
    help.getByRole("heading", { name: "Find your past invoices" }),
  ).toBeVisible();
  await expect(help.getByRole("listbox")).not.toBeVisible();
});

test("a preview card with a frame shows the code of its example", async ({
  page,
}) => {
  test.skip(...withoutPlus);
  await gotoAndSettle(page, "/react/recipes/combobox/");

  const card = await getCard(page, "Grouped Options");
  await getCodeButton(card).click();
  const code = getCode(card);
  // The code is busy until it shows. Before that, Firefox renders it in a long
  // task and the highlighted lines in another, which a slow runner can stretch
  // past the assertion timeout, so the wait uses the test budget, like the
  // frame waits in the helpers.
  await code.and(page.locator(":not([aria-busy])")).waitFor();
  await expect(code).toContainText("export default function Example");
});

test("preview card frames do not scroll or take focus until activated", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/combobox/");
  const iframe = page.locator('iframe[title="Grouped Options"]');
  const frame = await waitForFrameHydration(iframe);
  const combobox = frame.getByRole("combobox", { name: "Room" });
  const getPageScroll = () => page.evaluate(() => window.scrollY);
  const getFrameScroll = () =>
    frame.locator("html").evaluate((html) => html.scrollTop);
  // The frame scrolls to the popup that it opens before the card shows it.
  await expect(iframe.locator("xpath=..")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  const frameScroll = await getFrameScroll();
  // Only touch screens stop the scroll containers of an inactive frame. Here,
  // the frame passes the wheel to the card.
  await expect(frame.getByRole("listbox")).toHaveCSS("overflow-y", "auto");

  // Some components move focus on hover. The inactive frame ignores these calls
  // so the docs page keeps focus.
  await combobox.evaluate((element) => element.focus());
  await expect(combobox).not.toBeFocused();

  const box = await iframe.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  const pageScroll = await getPageScroll();
  await page.mouse.wheel(0, 200);
  await expect.poll(getPageScroll).toBeGreaterThan(pageScroll);
  expect(await getFrameScroll()).toBe(frameScroll);

  // A click inside the frame activates it. The wheel can leave the corner of
  // the frame above the window, so the locator click scrolls the frame into
  // view and reads its box right before the click.
  // https://github.com/ariakit/ariakit/issues/8207
  await iframe.click({ position: { x: 8, y: 8 } });
  await combobox.evaluate((element) => element.focus());
  await expect(combobox).toBeFocused();
  // WebKit applies the new root overflow to wheel scrolling on a later
  // rendering update, which no page state reports.
  await flushFrames(page);
  await page.mouse.wheel(0, 200);
  await expect.poll(getFrameScroll).toBeGreaterThan(frameScroll);
});

test("preview card frames scroll vertically after a horizontal scroll", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/combobox/");
  const region = page.getByRole("region", { name: "Grouped Options" });
  const iframe = page.locator('iframe[title="Grouped Options"]');
  const frame = await waitForFrameHydration(iframe);
  // The card activates the frame for the page, so it waits for the card to
  // hydrate too, which can come after the frame.
  await waitForShownFrame(page, "Grouped Options");
  // The handle names the viewport it resizes.
  const handle = region.getByRole("separator", {
    name: "Resize preview",
    includeHidden: true,
  });
  const viewportId = await handle.getAttribute("aria-controls");
  const viewport = page.locator(`[id="${viewportId}"]`);
  const html = frame.locator("html");
  const getFrameScroll = () =>
    html.evaluate((element) => ({
      left: element.scrollLeft,
      top: element.scrollTop,
    }));
  const getPageScroll = () => page.evaluate(() => window.scrollY);
  await widenExample(frame.locator("body"));
  await expect
    .poll(() => html.evaluate((el) => el.scrollWidth > el.clientWidth))
    .toBe(true);
  await iframe.scrollIntoViewIfNeeded();
  const frameScroll = await getFrameScroll();
  const box = await iframe.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  // A vertical scroll still scrolls the docs page, even when the gesture drifts
  // sideways. The drift stays under the 10 pixels that make a gesture
  // horizontal, so the preview stays inactive whether or not it comes within
  // 200ms of the vertical event. Tests in preview-cards.chrome.e2e.ts set the
  // event times to cover a larger drift within the gesture.
  const inactiveScroll = await getPageScroll();
  await page.mouse.wheel(0, 100);
  await page.mouse.wheel(8, 0);
  await expect.poll(getPageScroll).toBeGreaterThan(inactiveScroll);
  // The card would activate the frame with messages between the documents,
  // which no state reports until the frame becomes active.
  await flushFrames(page);
  expect(await getFrameScroll()).toEqual(frameScroll);
  await expect(html).not.toHaveAttribute("data-preview-active", "");
  const pageScroll = await getPageScroll();
  // The preview takes a wheel gesture as horizontal once it moved more sideways
  // than up or down, and a gesture ends 200ms after its last event.
  await page.waitForTimeout(250);

  // A horizontal scroll does not move the docs page, so the frame takes it.
  // Trackpads start a gesture with small deltas in both directions, before its
  // direction shows, and those don't scroll the docs page either.
  await page.mouse.wheel(4, 2);
  await page.mouse.wheel(200, 0);
  await expect
    .poll(async () => (await getFrameScroll()).left)
    .toBeGreaterThan(frameScroll.left);
  await expect(html).toHaveAttribute("data-preview-active", "");
  await expect.poll(() => hasBrandEdge(viewport)).toBe(true);

  // WebKit applies the new root overflow to wheel scrolling on a later
  // rendering update, which no page state reports.
  await flushFrames(page);
  await page.mouse.wheel(0, 200);
  await expect
    .poll(async () => (await getFrameScroll()).top)
    .toBeGreaterThan(frameScroll.top);
  expect(await getPageScroll()).toBe(pageScroll);
});

test("preview card frames pass the wheel to the page over contained scroll areas", async ({
  page,
}) => {
  // Playwright runs Safari without an HTTP cache, so the frames of this page
  // download its scripts again, which takes long on a slow runner.
  test.slow();
  // The example sidebar shows at this width.
  await page.setViewportSize({ width: 1600, height: 900 });
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const iframe = page.locator('iframe[title="Accordion Sections"]');
  const frame = await waitForFrameHydration(iframe);
  // The card passes the wheel from the frame to the page, so it waits for the
  // card to hydrate too, which can come after the frame.
  await waitForShownFrame(page, "Accordion Sections");
  const link = frame.getByRole("link", { name: /Combobox/ });
  await expect(link).toBeVisible();
  // Contain the overscroll of the open section, as an app could, so it keeps
  // the wheel from the page even though its links fit.
  await link.evaluate((element) => {
    const section = element.closest(".ui-disclosure-content > *");
    if (!(section instanceof HTMLElement)) throw new Error("No section");
    section.style.overscrollBehavior = "contain";
  });
  const box = await link.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  const getPageScroll = () => page.evaluate(() => window.scrollY);
  const pageScroll = await getPageScroll();
  await page.mouse.wheel(0, 200);
  await expect.poll(getPageScroll).toBeGreaterThan(pageScroll);
});

test("preview card frames scroll after a resize with the handle", async ({
  page,
}) => {
  // The frame reloads twice below, and WebKit revalidates every module of the
  // example on each reload, which takes several seconds on a slow runner.
  test.slow();
  // The card is wide enough to resize.
  await page.setViewportSize({ width: 1600, height: 900 });
  await gotoAndSettle(page, "/react/recipes/combobox/");
  const iframe = page.locator('iframe[title="Links with Highlighted Matches"]');
  const frame = await waitForFrameHydration(iframe);
  const root = frame.locator("html");
  // The frame scrolls to the popup that it opens before the card shows it.
  await waitForShownFrame(page, "Links with Highlighted Matches");
  const getPageScroll = () => page.evaluate(() => window.scrollY);
  const getFrameScroll = () => root.evaluate((html) => html.scrollTop);
  const handle = page
    .getByRole("region", { name: "Links with Highlighted Matches" })
    .getByRole("separator", { name: "Resize preview" });

  const handleBox = await handle.boundingBox();
  expect(handleBox).not.toBeNull();
  if (!handleBox) return;
  const y = handleBox.y + handleBox.height / 2;
  const startX = handleBox.x + handleBox.width / 2;
  await page.mouse.move(startX, y);
  await page.mouse.down();
  await page.mouse.move(startX - 100, y, { steps: 4 });
  await page.mouse.up();
  await expect(root).toHaveAttribute("data-preview-active", "");

  const box = await iframe.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;
  // The corner of the frame is clear of the popup, which scrolls on its own. A
  // drag on the handle could leave Chrome sending this wheel to the docs page.
  // https://github.com/ariakit/ariakit/issues/8054
  await page.mouse.move(box.x + 8, box.y + 8);
  const frameScroll = await getFrameScroll();
  const pageScroll = await getPageScroll();
  // WebKit applies the new root overflow to wheel scrolling on a later
  // rendering update, which no page state reports.
  await flushFrames(page);
  // The frame starts scrolled down to its open popup.
  expect(frameScroll).toBeGreaterThan(0);
  await page.mouse.wheel(0, -200);
  await expect.poll(getFrameScroll).toBeLessThan(frameScroll);
  expect(await getPageScroll()).toBe(pageScroll);

  // A click on the docs page makes the frame inactive again.
  await page.getByRole("heading", { name: "Combobox", level: 1 }).click();
  await expect(root).not.toHaveAttribute("data-preview-active", "");

  // A key on the handle also counts as a resize.
  await handle.press("ArrowRight");
  await expect(root).toHaveAttribute("data-preview-active", "");

  // A new document in the frame stays active while focus stays on the handle,
  // such as when the example reloads itself.
  const childFrame = await (await iframe.elementHandle())?.contentFrame();
  expect(childFrame).toBeTruthy();
  if (!childFrame) return;
  const reloaded = page.waitForEvent("framenavigated", (navigated) => {
    return navigated === childFrame;
  });
  await root.evaluate(() => location.reload());
  await reloaded;
  await waitForFrameHydration(iframe);
  await expect(root).toHaveAttribute("data-preview-active", "");
  await expect(handle).toBeFocused();

  // A click in another preview frame sends no event to the docs page, but it
  // also makes the frame inactive, even after a click in the frame itself.
  await iframe.click({ position: { x: 8, y: 8 } });
  await expect(root).toHaveAttribute("data-preview-active", "");
  const otherFrame = page.locator('iframe[title="Grouped Options"]');
  await otherFrame.click({ position: { x: 8, y: 8 } });
  await expect(root).not.toHaveAttribute("data-preview-active", "");

  // A new document in the frame stays inactive once focus is in another frame.
  const reloadedAgain = page.waitForEvent("framenavigated", (navigated) => {
    return navigated === childFrame;
  });
  await root.evaluate(() => location.reload());
  await reloadedAgain;
  // The card would replay the activation when the new document reports its
  // location while it parses, long before it hydrates.
  await waitForFrameHydration(iframe);
  await expect(root).not.toHaveAttribute("data-preview-active", "");
});

test("preview card frames scroll after a click on the card", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/combobox/");
  const region = page.getByRole("region", { name: "Grouped Options" });
  const card = region.locator("[data-preview-card]");
  const iframe = page.locator('iframe[title="Grouped Options"]');
  const frame = await waitForFrameHydration(iframe);
  const root = frame.locator("html");
  // The frame scrolls to the popup that it opens before the card shows it.
  await expect(iframe.locator("xpath=..")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  // The handle names the viewport it resizes.
  const handle = region.getByRole("separator", {
    name: "Resize preview",
    includeHidden: true,
  });
  const viewportId = await handle.getAttribute("aria-controls");
  const viewport = page.locator(`[id="${viewportId}"]`);
  const getPageScroll = () => page.evaluate(() => window.scrollY);
  const getFrameScroll = () => root.evaluate((html) => html.scrollTop);
  const getHeight = () => {
    return card.evaluate((element) => element.getBoundingClientRect().height);
  };
  const inactiveEdge = await getViewportEdge(viewport);
  expect(await hasBrandEdge(viewport)).toBe(false);
  const inactiveHeight = await getHeight();

  // A click on the title in the top bar moves focus to the card, which lets the
  // frame scroll and gives the viewport a brand border.
  await region.getByRole("heading", { name: "Grouped Options" }).click();
  await expect(card).toBeFocused();
  await expect(root).toHaveAttribute("data-preview-active", "");
  await expect.poll(() => hasBrandEdge(viewport)).toBe(true);
  // The brand border does not resize the card.
  expect(await getHeight()).toBe(inactiveHeight);

  const box = await iframe.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;
  // The corner of the frame is clear of the popup, which scrolls on its own.
  await page.mouse.move(box.x + 8, box.y + 8);
  const frameScroll = await getFrameScroll();
  const pageScroll = await getPageScroll();
  // WebKit applies the new root overflow to wheel scrolling on a later
  // rendering update, which no page state reports.
  await flushFrames(page);
  await page.mouse.wheel(0, 200);
  await expect.poll(getFrameScroll).toBeGreaterThan(frameScroll);
  expect(await getPageScroll()).toBe(pageScroll);

  // A click on the docs page makes the frame inactive again.
  await page.getByRole("heading", { name: "Combobox", level: 1 }).click();
  await expect(root).not.toHaveAttribute("data-preview-active", "");
  await expect.poll(() => getViewportEdge(viewport)).toBe(inactiveEdge);

  // A click in the frame also gives the viewport a brand border. The click on
  // the heading can scroll the page, so the locator click scrolls the frame
  // into view and reads its box right before the click.
  // https://github.com/ariakit/ariakit/issues/8207
  await iframe.click({ position: { x: 8, y: 8 } });
  await expect(root).toHaveAttribute("data-preview-active", "");
  await expect.poll(() => hasBrandEdge(viewport)).toBe(true);

  // A click in another preview frame sends no event to the docs page, but the
  // card loses its brand border, even after a click on its top bar.
  await region.getByRole("heading", { name: "Grouped Options" }).click();
  await iframe.click({ position: { x: 8, y: 8 } });
  await expect(root).toHaveAttribute("data-preview-active", "");
  const otherFrame = page.locator(
    'iframe[title="Links with Highlighted Matches"]',
  );
  await otherFrame.click({ position: { x: 8, y: 8 } });
  await expect(root).not.toHaveAttribute("data-preview-active", "");
  await expect.poll(() => getViewportEdge(viewport)).toBe(inactiveEdge);
});

test("Escape makes preview card frames inactive once their example closes its popup", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/combobox/");
  const region = page.getByRole("region", { name: "Grouped Options" });
  const iframe = page.locator('iframe[title="Grouped Options"]');
  const frame = await waitForFrameHydration(iframe);
  const root = frame.locator("html");

  const combobox = frame.getByRole("combobox", { name: "Room" });
  // The frame scrolls to the popup that it opens before the card shows it.
  await expect(iframe.locator("xpath=..")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  const viewport = await getPreviewViewport(region);
  const inactiveEdge = await getViewportEdge(viewport);

  await combobox.click();
  await expect(frame.getByRole("listbox")).toBeVisible();
  await expect(root).toHaveAttribute("data-preview-active", "");
  await expect.poll(() => hasBrandEdge(viewport)).toBe(true);

  // The example handles the Escape that closes its popup, so the frame stays
  // active.
  await page.keyboard.press("Escape");
  await expect(frame.getByRole("listbox")).not.toBeVisible();
  // An Escape that the example doesn't handle makes the frame inactive with a
  // message to the card and one back, which take a task each.
  await flushFrames(page);
  await expect(root).toHaveAttribute("data-preview-active", "");
  expect(await hasBrandEdge(viewport)).toBe(true);

  // The next Escape makes the frame inactive. Focus stays in the frame.
  await page.keyboard.press("Escape");
  await expect(root).not.toHaveAttribute("data-preview-active", "");
  await expect.poll(() => getViewportEdge(viewport)).toBe(inactiveEdge);
  await expect(combobox).toBeFocused();

  // Another key in the frame makes it active again.
  await page.keyboard.press("Shift");
  await expect(root).toHaveAttribute("data-preview-active", "");
  await expect.poll(() => hasBrandEdge(viewport)).toBe(true);

  // The same goes for the card outside the frame. A click on the title in the
  // top bar moves focus to the card.
  await region.getByRole("heading", { name: "Grouped Options" }).click();
  await expect(region.locator("[data-preview-card]")).toBeFocused();
  await expect(root).toHaveAttribute("data-preview-active", "");
  await page.keyboard.press("Escape");
  await expect(root).not.toHaveAttribute("data-preview-active", "");
  await expect.poll(() => getViewportEdge(viewport)).toBe(inactiveEdge);
  await page.keyboard.press("Shift");
  await expect(root).toHaveAttribute("data-preview-active", "");
  await expect.poll(() => hasBrandEdge(viewport)).toBe(true);
});

test("Escape keeps preview card frames active while it closes a native dialog or popover", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/combobox/");
  const iframe = page.locator('iframe[title="Grouped Options"]');
  const frame = await waitForFrameHydration(iframe);
  const root = frame.locator("html");

  await expect(iframe.locator("xpath=..")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  // A click in the frame below the example activates the frame, and it is
  // outside the popup that the example opened, which would take each Escape.
  const frameBox = await iframe.boundingBox();
  if (!frameBox) throw new Error("The frame has no box");
  await iframe.click({ position: { x: 8, y: frameBox.height - 8 } });
  await expect(frame.getByRole("listbox")).not.toBeVisible();
  await expect(root).toHaveAttribute("data-preview-active", "");
  const { dialog, popover, showDialog, showPopover } = await addNativePopups(
    frame.locator("body"),
  );

  await showDialog();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  // An Escape that the page doesn't handle makes the frame inactive with a
  // message to the card and one back, which take a task each.
  await flushFrames(page);
  await expect(root).toHaveAttribute("data-preview-active", "");

  await showPopover();
  await expect(popover).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(popover).not.toBeVisible();
  // The same messages as above.
  await flushFrames(page);
  await expect(root).toHaveAttribute("data-preview-active", "");

  // With nothing left to close, the next Escape makes the frame inactive.
  await page.keyboard.press("Escape");
  await expect(root).not.toHaveAttribute("data-preview-active", "");
});

test("preview cards show the popup of their example open", async ({ page }) => {
  await page.goto("/react/recipes/combobox/", { waitUntil: "commit" });
  const revealed = await getRevealedComboboxState(page);
  // The card waits for the example to hydrate before it shows the frame, so a
  // failure here means the card showed the frame too early, and a failure on
  // the popup state below means the example did not open it.
  expect(revealed.hydrated).toBe(true);
  expect(revealed.expanded).toBe("true");

  const iframe = page.locator('iframe[title="Grouped Options"]');
  const html = iframe.contentFrame().locator("html");
  // The frame centers the popup two frames after its first scroll, and no state
  // reports a scroll that would follow the reveal.
  await flushFrames(page);
  expect(await html.evaluate((element) => element.scrollTop)).toBe(
    revealed.scrollTop,
  );

  await iframe.scrollIntoViewIfNeeded();
  const preview = iframe.contentFrame();
  const combobox = preview.getByRole("combobox", { name: "Room" });
  const listbox = preview.getByRole("listbox");
  await expect(listbox).toBeVisible();
  // The frame stays inactive, so the popup does not take focus from the page.
  await expect(combobox).not.toBeFocused();

  // The frame scrolls so the popup opens below the combobox and its label.
  const frameBox = await iframe.boundingBox();
  const labelBox = await preview
    .getByText("Room", { exact: true })
    .boundingBox();
  const comboboxBox = await combobox.boundingBox();
  const listboxBox = await listbox.boundingBox();
  expect(frameBox).not.toBeNull();
  expect(labelBox).not.toBeNull();
  expect(comboboxBox).not.toBeNull();
  expect(listboxBox).not.toBeNull();
  if (!frameBox || !labelBox || !comboboxBox || !listboxBox) return;
  expect(labelBox.y).toBeGreaterThanOrEqual(frameBox.y);
  expect(listboxBox.y).toBeGreaterThanOrEqual(
    comboboxBox.y + comboboxBox.height,
  );

  // Interactions on the docs page do not close the popup in the frame, also
  // while the panel of the card covers it.
  const card = await getCard(page, "Grouped Options");
  await getCodeButton(card).click();
  await expect(iframe).toBeHidden();
  expect(await combobox.getAttribute("aria-expanded")).toBe("true");
  // Escape on the docs page closes the panel, and the frame doesn't get it.
  await page.keyboard.press("Escape");
  await expect(iframe).toBeVisible();
  // A message to the frame would take a task, which no state reports. The popup
  // stays visible while it animates out, so the combobox tells if it closed.
  await flushFrames(page);
  expect(await combobox.getAttribute("aria-expanded")).toBe("true");

  // A click in the frame below the example is outside the popup and closes it.
  await iframe.click({ position: { x: 8, y: frameBox.height - 8 } });
  await expect(listbox).not.toBeVisible();
  await expect(combobox).toHaveAttribute("aria-expanded", "false");
});

test("preview cards wait for a slow example to open its popup", async ({
  page,
}) => {
  // On a slow network, the example module arrives seconds after the frame
  // requests it. Some browsers fire the load event of the frame before then, so
  // the example hydrates and opens its popup long after its frame loads.
  const routedFrames = await routeExampleModules(page, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    await route.fallback();
  });
  await page.goto("/react/recipes/combobox/", { waitUntil: "commit" });
  const revealed = await getRevealedComboboxState(page);
  expect(routedFrames).toContain("/react/previews/combobox/grouped-options/");
  expect(revealed.expanded).toBe("true");
});

// https://github.com/ariakit/ariakit/issues/8429
test("preview cards wait for the reports of a page whose frame loads first", async ({
  page,
}) => {
  // The card can hydrate after the page in its frame reported that it is
  // opening its popup, and the load event of the frame can reach the card
  // before the next report. The docs page holds the reports until the test
  // delivers them, as a busy main thread would.
  await page.addInitScript(() => {
    if (window.self !== window.top) return;
    const held: MessageEvent[] = [];
    let holding = true;
    const holdReport = (event: MessageEvent) => {
      if (!holding) return;
      if (event.data?.type !== "ariakit-preview") return;
      held.push(event);
      event.stopImmediatePropagation();
    };
    window.addEventListener("message", holdReport, true);
    // No state in the card shows the load event of the frame while the reports
    // are held, so the docs page records it. The initial empty document of the
    // frame can also fire one, so it must be the embedded page.
    const recordFrameLoad = (event: Event) => {
      const { target } = event;
      if (!(target instanceof HTMLIFrameElement)) return;
      if (target.title !== "Grouped Options") return;
      const doc = target.contentDocument;
      if (!doc?.querySelector("html[data-preview-embedded]")) return;
      Reflect.set(window, "previewFrameLoaded", true);
    };
    document.addEventListener("load", recordFrameLoad, true);
    Reflect.set(window, "deliverPreviewReports", () => {
      holding = false;
      for (const { data, source } of held) {
        window.dispatchEvent(new MessageEvent("message", { data, source }));
      }
    });
  });
  // The frame loads only after the card island starts to hydrate, so the card
  // handles the load event of the frame.
  const { promise: frameLoading, resolve: loadFrame } =
    Promise.withResolvers<void>();
  await page.route(
    "**/react/previews/combobox/grouped-options/",
    async (route) => {
      if (route.request().frame() === page.mainFrame()) return route.fallback();
      await frameLoading;
      await route.fallback();
    },
  );
  await page.goto("/react/recipes/combobox/", { waitUntil: "commit" });
  const iframe = page.locator('iframe[title="Grouped Options"]');
  const viewport = page.locator(":has(> iframe[title='Grouped Options'])");
  // The card hydrates once it comes near the window.
  await iframe.scrollIntoViewIfNeeded();
  // On a slow runner, the card can take longer than the assertion timeout to
  // hydrate, and the frame to load, so these waits use the test budget.
  await page
    .locator("astro-island:not([ssr])", { has: iframe })
    .waitFor({ state: "attached" });
  loadFrame();

  // WebKit can fire the load event of the frame some time after its page is
  // complete, so the wait follows the event itself.
  await page.waitForFunction(() => Reflect.get(window, "previewFrameLoaded"));
  // The card handles the load event in the same dispatch, and renders the
  // result on the next frames, which no state reports while the reports are
  // held.
  await flushFrames(page);
  await expect(viewport).toHaveAttribute("aria-busy", "true");

  await page.evaluate(() => {
    const deliverPreviewReports = Reflect.get(window, "deliverPreviewReports");
    if (typeof deliverPreviewReports !== "function") {
      throw new Error("The init script did not hold the reports");
    }
    deliverPreviewReports();
  });
  const revealed = await getRevealedComboboxState(page);
  expect(revealed.hydrated).toBe(true);
  expect(revealed.expanded).toBe("true");
});

test("preview cards hover the trigger of an example that opens on hover", async ({
  page,
}) => {
  await routePhotos(page);
  await page.goto("/react/recipes/tooltip/", { waitUntil: "commit" });
  const iframe = await waitForShownFrame(page, "Tooltip");
  await iframe.scrollIntoViewIfNeeded();
  const preview = iframe.contentFrame();
  // The tooltip shows after its own delay, which the card does not wait for.
  await expect(
    preview.getByRole("tooltip", { name: "Notifications" }),
  ).toBeVisible();
  // The frame stays inactive, so the hover does not move focus into it.
  await expect(
    preview.getByRole("button", { name: "Notifications" }),
  ).not.toBeFocused();
  // The pointer over the docs page does not reach the frame, so the tooltip
  // stays open. A move in the frame would hide it in a 0ms timer, and the
  // tooltip would stay displayed for its 120ms exit transition, so the wait
  // crosses both.
  await page.mouse.move(0, 0, { steps: 4 });
  await flushFrames(page);
  await page.waitForTimeout(150);
  // A retrying assertion would also pass if the tooltip hid and showed again.
  expect(
    await preview.getByRole("tooltip", { name: "Notifications" }).isVisible(),
  ).toBe(true);
});

test("preview cards resize their viewport from the end edge", async ({
  page,
}) => {
  // The card starts wider than the shell breakpoint that folds the sidebar.
  await page.setViewportSize({ width: 1600, height: 900 });
  await gotoAndSettle(page, "/react/recipes/app-shell/");
  const iframe = page.locator('iframe[title="App Shell"]');
  const preview = await waitForFrameHydration(iframe);
  const handle = page
    .getByRole("region", { name: "App Shell" })
    .getByRole("separator", { name: "Resize preview" });
  await expect(
    preview.getByRole("navigation", { name: "Guides" }),
  ).toBeVisible();
  // The server renders the handle with an empty range, and the card measures
  // its width once it hydrates, which can happen after the frame hydrates.
  await expect(handle).not.toHaveAttribute("aria-valuemax", "0");
  const fullWidth = (await handle.getAttribute("aria-valuemax")) ?? "";
  await expect(handle).toHaveAttribute("aria-valuenow", fullWidth);
  // The viewport is as wide as the handle says. In a tile, the bar of the
  // handle is beside the viewport and takes none of that width.
  const viewportId = await handle.getAttribute("aria-controls");
  const viewport = page.locator(`[id="${viewportId}"]`);
  const getViewportWidth = () =>
    viewport.evaluate((element) =>
      Math.floor(element.getBoundingClientRect().width),
    );
  await expect.poll(getViewportWidth).toBe(Number(fullWidth));

  const box = await handle.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;
  const y = box.y + box.height / 2;
  const startX = box.x + box.width / 2;
  await page.mouse.move(startX, y);
  await page.mouse.down();
  // The drag moves over the frame, which must not take the pointer.
  await page.mouse.move(startX - (Number(fullWidth) - 480), y, { steps: 8 });
  await page.mouse.up();
  await expect(handle).toHaveAttribute("aria-valuenow", "480");
  await expect.poll(getViewportWidth).toBe(480);
  await expect(
    preview.getByRole("navigation", { name: "Guides" }),
  ).not.toBeVisible();

  await handle.press("End");
  await expect(handle).toHaveAttribute("aria-valuenow", fullWidth);
  await expect(
    preview.getByRole("navigation", { name: "Guides" }),
  ).toBeVisible();
  await handle.press("Home");
  await expect(handle).toHaveAttribute("aria-valuenow", "320");
  await expect.poll(getViewportWidth).toBe(320);
  await handle.press("Shift+ArrowRight");
  await expect(handle).toHaveAttribute("aria-valuenow", "480");
  await handle.press("ArrowLeft");
  await expect(handle).toHaveAttribute("aria-valuenow", "464");
  await handle.dblclick();
  await expect(handle).toHaveAttribute("aria-valuenow", fullWidth);
});

test("gallery tiles fill their row and scroll with it", async ({ page }) => {
  await page.setViewportSize({ width: 1724, height: 520 });
  await gotoAndSettle(page, "/react/recipes/skeleton/");
  // Each tile region stretches to its grid row, and the card inside it fills
  // the tile. The card comes before the cell of the code of the tile.
  const getRow = (title: string) => page.getByRole("region", { name: title });
  const getCard = (title: string) =>
    getRow(title).locator(":scope > :first-child");
  const article = page.getByRole("region", { name: "Paragraph Lines" });
  await waitForArticle(article);
  const viewport = await getPreviewViewport(article);
  // The status reports the load before the text replaces the placeholders row
  // by row, and the text takes more lines, so the row grows after the status.
  // It stops once the article tile fits on the screen and its example scrolls.
  await expect
    .poll(() =>
      viewport.evaluate(
        (element) => element.scrollHeight > element.clientHeight,
      ),
    )
    .toBe(true);

  const articleCard = await getRect(getCard("Paragraph Lines"));
  const filterCard = await getRect(getCard("Reload on Filter"));
  expect(filterCard.height).toBeCloseTo(articleCard.height, 0);
  // The article tile fits on the screen, so its example scrolls instead.
  expect(articleCard.height).toBeLessThanOrEqual(520);
  // A tile that takes the whole row fills its width.
  const fullRow = await getRect(getRow("Animations"));
  const fullRowCard = await getRect(getCard("Animations"));
  expect(fullRowCard.width).toBeCloseTo(fullRow.width, 0);

  // In the middle of the row, both tiles scroll with the row, below the sticky
  // headers.
  await article.evaluate((element) => element.scrollIntoView());
  await page.evaluate(() => window.scrollBy(0, 200));
  await expect
    .poll(async () => (await getRect(getRow("Paragraph Lines"))).top)
    .toBeLessThan(0);
  for (const title of ["Reload on Filter", "Paragraph Lines"]) {
    const row = await getRect(getRow(title));
    expect((await getRect(getCard(title))).top).toBeCloseTo(row.top, 0);
  }
});

// The lines of the grid are the edge of a gallery tile. A card outside a
// gallery has no grid around it, so its crosshair draws its edge.
test("a preview card outside a gallery has the edge of its own window", async ({
  page,
}) => {
  await gotoAndSettle(page, GROUPED_OPTIONS_GUIDE);
  const region = page.getByRole("region", { name: "Grouped Options" });
  const card = region.locator("[data-preview-card]");
  // The frame loads once it comes near the viewport.
  await card.scrollIntoViewIfNeeded();
  const iframe = await waitForShownFrame(page, "Grouped Options");
  await expect(card).toHaveCSS("border-top-left-radius", "0px");
  await expect(card.locator("[data-tile-crosshair]")).not.toHaveCSS(
    "box-shadow",
    "none",
  );
  expect(await hasBrandEdge(card)).toBe(false);
  const inactiveBox = await card.boundingBox();

  // The corner of the frame is outside of the example.
  await iframe.click({ position: { x: 8, y: 8 } });
  await expect.poll(() => hasBrandEdge(card)).toBe(true);
  // The click can scroll the page, so only the size stays the same.
  const activeBox = await card.boundingBox();
  expect(activeBox?.width).toBe(inactiveBox?.width);
  expect(activeBox?.height).toBe(inactiveBox?.height);

  await region.getByRole("button", { name: "Copy prompt" }).click();
  await getPanelCode(region).waitFor();
  const openBox = await card.boundingBox();
  expect(openBox?.width).toBe(inactiveBox?.width);
  expect(openBox?.height).toBe(inactiveBox?.height);
});

test("a preview card outside a gallery shows a preview taller than the window", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  await gotoAndSettle(page, GROUPED_OPTIONS_GUIDE);
  const region = await getCard(page, "Grouped Options");
  await waitForShownFrame(page, "Grouped Options");
  const card = region.locator("[data-preview-card]");
  // No guide has an example with a `minHeight`, which sets this value.
  await region
    .locator("[data-preview-card-root]")
    .evaluate((element) =>
      element.style.setProperty("--preview-card-min-height", "38rem"),
    );
  const viewport = await getPreviewViewport(region);
  await expect
    .poll(async () => (await getRect(viewport)).height)
    .toBeGreaterThanOrEqual(608);
  // The card clips what is past its edge, so the preview must end inside it.
  const cardRect = await getRect(card);
  const viewportRect = await getRect(viewport);
  expect(viewportRect.bottom).toBeLessThanOrEqual(cardRect.bottom);
});

test("inline previews scroll only after focus moves into them", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 520 });
  await gotoAndSettle(page, "/react/recipes/skeleton/");
  const article = page.getByRole("region", { name: "Paragraph Lines" });
  await waitForArticle(article);
  // The handle names the viewport it resizes.
  const handle = article.getByRole("separator", {
    name: "Resize preview",
    includeHidden: true,
  });
  const viewportId = await handle.getAttribute("aria-controls");
  const viewport = page.locator(`[id="${viewportId}"]`);
  const getViewportScroll = () =>
    viewport.evaluate((element) => element.scrollTop);
  const getPageScroll = () => page.evaluate(() => window.scrollY);
  await expect
    .poll(() => viewport.evaluate((el) => el.scrollHeight > el.clientHeight))
    .toBe(true);

  await viewport.evaluate((element) => element.scrollIntoView());
  const box = await viewport.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;
  await page.mouse.move(box.x + 24, box.y + 120);
  const pageScroll = await getPageScroll();
  await page.mouse.wheel(0, 100);
  await expect.poll(getPageScroll).toBeGreaterThan(pageScroll);
  expect(await getViewportScroll()).toBe(0);

  // A click in the example moves focus into it, so the next wheel scrolls it.
  const activeBox = await viewport.boundingBox();
  expect(activeBox).not.toBeNull();
  if (!activeBox) return;
  await page.mouse.click(activeBox.x + 24, activeBox.y + 120);
  await expect(viewport).toBeFocused();
  await page.mouse.wheel(0, 100);
  await expect.poll(getViewportScroll).toBeGreaterThan(0);
});

test("inline previews scroll vertically after a horizontal scroll", async ({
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
  const getViewportScroll = () =>
    viewport.evaluate((element) => ({
      left: element.scrollLeft,
      top: element.scrollTop,
    }));
  const getPageScroll = () => page.evaluate(() => window.scrollY);
  await widenExample(viewport);
  await expect
    .poll(() =>
      viewport.evaluate(
        (el) =>
          el.scrollWidth > el.clientWidth && el.scrollHeight > el.clientHeight,
      ),
    )
    .toBe(true);
  await viewport.evaluate((element) => element.scrollIntoView());
  const box = await viewport.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;
  await page.mouse.move(box.x + 24, box.y + 120);
  // A vertical scroll still scrolls the docs page, even when the gesture drifts
  // sideways. The drift stays under the 10 pixels that make a gesture
  // horizontal, so the preview stays inactive whether or not it comes within
  // 200ms of the vertical event. Tests in preview-cards.chrome.e2e.ts set the
  // event times to cover a larger drift within the gesture.
  const inactiveScroll = await getPageScroll();
  await page.mouse.wheel(0, 100);
  await page.mouse.wheel(8, 0);
  await expect.poll(getPageScroll).toBeGreaterThan(inactiveScroll);
  // The card would show an activation on the next frame, which no state reports
  // before it.
  await flushFrames(page);
  expect(await getViewportScroll()).toEqual({ left: 0, top: 0 });
  expect(await hasBrandEdge(viewport)).toBe(false);
  const pageScroll = await getPageScroll();
  // The preview takes a wheel gesture as horizontal once it moved more sideways
  // than up or down, and a gesture ends 200ms after its last event.
  await page.waitForTimeout(250);

  // A horizontal scroll does not move the docs page, so the example takes it.
  // Trackpads start a gesture with small deltas in both directions, before its
  // direction shows, and those don't scroll the docs page either.
  await page.mouse.wheel(4, 2);
  await page.mouse.wheel(100, 0);
  await expect
    .poll(async () => (await getViewportScroll()).left)
    .toBeGreaterThan(0);
  await expect.poll(() => hasBrandEdge(viewport)).toBe(true);
  await page.mouse.wheel(0, 100);
  await expect
    .poll(async () => (await getViewportScroll()).top)
    .toBeGreaterThan(0);
  expect(await getPageScroll()).toBe(pageScroll);
});

test("inline previews scroll a trail that starts at its end horizontally", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoAndSettle(page, "/react/recipes/breadcrumb/");
  const article = page.getByRole("region", { name: "Scrolling Trail" });
  await article.scrollIntoViewIfNeeded();
  const handle = article.getByRole("separator", {
    name: "Resize preview",
    includeHidden: true,
  });
  // The card hydrates when it scrolls into view, and then measures the width
  // that the handle can resize to. Its wheel listener comes with hydration.
  await handle.and(page.locator("[data-enabled]")).waitFor({
    state: "attached",
  });
  const viewportId = await handle.getAttribute("aria-controls");
  const viewport = page.locator(`[id="${viewportId}"]`);
  // The trail scrolls in a reversed row, so it starts at a scroll position of
  // zero and scrolls toward its start with negative positions.
  const trail = viewport.getByRole("navigation", { name: "Breadcrumb" });
  await expect
    .poll(() => trail.evaluate((el) => el.scrollWidth > el.clientWidth))
    .toBe(true);
  const getTrailScroll = () => trail.evaluate((el) => el.scrollLeft);
  expect(await getTrailScroll()).toBe(0);
  const box = await trail.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(-100, 0);
  await expect.poll(getTrailScroll).toBeLessThan(0);
  await expect.poll(() => hasBrandEdge(viewport)).toBe(true);
});

test("inline previews scroll after a click on their card", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 520 });
  await gotoAndSettle(page, "/react/recipes/skeleton/");
  const article = page.getByRole("region", { name: "Paragraph Lines" });
  await waitForArticle(article);
  const card = article.locator("[data-preview-card]");
  const handle = article.getByRole("separator", {
    name: "Resize preview",
    includeHidden: true,
  });
  const viewportId = await handle.getAttribute("aria-controls");
  const viewport = page.locator(`[id="${viewportId}"]`);
  const getViewportScroll = () =>
    viewport.evaluate((element) => element.scrollTop);
  await expect
    .poll(() => viewport.evaluate((el) => el.scrollHeight > el.clientHeight))
    .toBe(true);
  const inactiveEdge = await getViewportEdge(viewport);
  expect(await hasBrandEdge(viewport)).toBe(false);

  // A click on the title in the top bar moves focus to the card, which lets the
  // example scroll and gives the viewport a brand border. The title links to
  // the card, so the URL points to the card after the click.
  const titleLink = article.getByRole("link", { name: "Paragraph Lines" });
  await titleLink.click();
  await expect(page).toHaveURL(/#paragraph-lines$/);
  await expect(card).toBeFocused();
  await expect.poll(() => hasBrandEdge(viewport)).toBe(true);
  // The click scrolls the title into view, which can leave the example below
  // the window.
  await viewport.evaluate((element) => element.scrollIntoView());
  const box = await viewport.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;
  await page.mouse.move(box.x + 24, box.y + 120);
  await page.mouse.wheel(0, 100);
  await expect.poll(getViewportScroll).toBeGreaterThan(0);

  // A click on the docs page makes the example inactive again.
  await page.getByRole("heading", { name: "Skeleton", level: 1 }).click();
  await expect.poll(() => getViewportEdge(viewport)).toBe(inactiveEdge);

  // A link to the card moves focus to it again, even when the URL already
  // points to the card.
  await titleLink.click();
  await expect(card).toBeFocused();
  await expect.poll(() => hasBrandEdge(viewport)).toBe(true);
});

test("Escape makes inline previews inactive once their example closes its popups", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/breadcrumb/");
  const article = page.getByRole("region", {
    name: "Whole-Step Select for Switching Neighbors",
  });
  // The card hydrates as it comes near the viewport. Astro removes the ssr
  // attribute of the island once it hydrates.
  await article.scrollIntoViewIfNeeded();
  await expect(article.locator("astro-island").first()).not.toHaveAttribute(
    "ssr",
  );
  const viewport = await getPreviewViewport(article);
  const select = article.getByRole("combobox", { name: "Switch section" });
  const inactiveEdge = await getViewportEdge(viewport);

  await select.click();
  await expect(page.getByRole("listbox")).toBeVisible();
  await expect.poll(() => hasBrandEdge(viewport)).toBe(true);

  // The example handles the Escape that closes its popup, so the preview stays
  // active.
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).not.toBeVisible();
  // The card updates its border on the next frame after an Escape that the
  // example doesn't handle.
  await flushFrames(page);
  expect(await hasBrandEdge(viewport)).toBe(true);

  const { dialog, popover, showDialog, showPopover } =
    await addNativePopups(viewport);
  await showDialog();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  // The same frame as above.
  await flushFrames(page);
  expect(await hasBrandEdge(viewport)).toBe(true);
  await showPopover();
  await expect(popover).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(popover).not.toBeVisible();
  // The same frame as above.
  await flushFrames(page);
  expect(await hasBrandEdge(viewport)).toBe(true);

  // The next Escape makes the preview inactive. Focus stays in the example.
  await page.keyboard.press("Escape");
  await expect.poll(() => getViewportEdge(viewport)).toBe(inactiveEdge);
  await expect(select).toBeFocused();

  // Another key in the example makes it active again.
  await page.keyboard.press("Shift");
  await expect.poll(() => hasBrandEdge(viewport)).toBe(true);
});

test("inline previews keep their padding around an example taller than the card", async ({
  page,
}) => {
  // The window is too short for the Slots example, so it scrolls in its card.
  await page.setViewportSize({ width: 1440, height: 400 });
  await gotoAndSettle(page, "/react/recipes/text-field/");
  const viewport = await getPreviewViewport(
    page.getByRole("region", { name: "Slots" }),
  );
  await viewport.scrollIntoViewIfNeeded();
  const { clientHeight, padding } = await viewport.evaluate((element) => ({
    clientHeight: element.clientHeight,
    padding: Number.parseFloat(getComputedStyle(element).paddingBottom),
  }));

  await viewport.evaluate((element) => {
    element.scrollTop = 0;
  });
  const start = await getExampleBox(viewport);
  expect(start.height).toBeGreaterThan(clientHeight);
  expect(start.top).toBeCloseTo(padding, 0);

  await viewport.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  const end = await getExampleBox(viewport);
  expect(end.bottom).toBeCloseTo(padding, 0);
});

// The inline examples hide until their cards have widths, and only the
// Horizontal example has a size container, which keeps its width in pixels. The
// others follow their cards in CSS again, which spares a layout on each frame
// of a resize. Firefox reports the cards to their observer before their first
// frame callback, so they need another report to be checked.
test("inline previews keep widths in pixels only for size containers", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAndSettle(page, "/react/recipes/text-field/");
  await expect(page.getByRole("region", { name: "Horizontal" })).toBeVisible();
  const getStyledStages = () =>
    page.evaluate(() => {
      const stages = document.querySelectorAll<HTMLElement>(
        "[data-preview-stage]",
      );
      return Array.from(stages)
        .filter((stage) => stage.style.width || stage.style.display)
        .map((stage) => stage.closest("section")?.id);
    });
  await expect.poll(getStyledStages).toEqual(["horizontal"]);
});

test("inline previews stay active when focus falls back to the page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await gotoAndSettle(page, "/react/recipes/skeleton/");
  const card = page.getByRole("region", { name: "Load More" });
  const handle = card.getByRole("separator", {
    name: "Resize preview",
    includeHidden: true,
  });
  const viewportId = await handle.getAttribute("aria-controls");
  const viewport = page.locator(`[id="${viewportId}"]`);
  const getViewportScroll = () =>
    viewport.evaluate((element) => element.scrollTop);
  await viewport.evaluate((element) => element.scrollIntoView());
  const loadMore = card.getByRole("button", { name: "Load more" });
  // The card hydrates when it scrolls into view, and the example enables the
  // button after its first posts load. On a slow runner, this can take longer
  // than the assertion timeout, so the wait uses the test budget, like
  // waitForArticle.
  await loadMore.and(page.locator(":enabled")).waitFor();
  // The button turns disabled while the posts load, so the browser moves focus
  // from it to the page.
  await loadMore.click();
  await expect(loadMore).toBeDisabled();
  await expect(loadMore).not.toBeFocused();
  // The click can scroll the button into view within the card.
  const viewportScroll = await getViewportScroll();
  await page.mouse.wheel(0, 100);
  await expect.poll(getViewportScroll).toBeGreaterThan(viewportScroll);
});

// https://github.com/ariakit/ariakit/issues/8153
test("preview card links clicked while the page loads move focus to the card", async ({
  page,
}) => {
  // The test loads the page twice and waits for each load, which waits for
  // every example script and preview frame of the page. In Safari on CI, that
  // can take most of the default budget.
  test.setTimeout(test.info().timeout * 2);
  await page.setViewportSize({ width: 1600, height: 1000 });
  const toc = page.getByRole("navigation", { name: "On this page" });
  const getCard = (title: string) =>
    page.getByRole("region", { name: title }).locator("[data-preview-card]");

  // A deep link scrolls to the card without moving focus to it.
  await gotoAndSettle(page, "/react/recipes/tooltip/#shortcuts");
  await expect(getCard("Keyboard Shortcuts")).not.toBeFocused();

  // On a slow network, the table of contents works while later sections are
  // still on the way. A held script before a section stops the parser there,
  // and the page scripts run only after the parser finishes.
  const { promise: released, resolve: release } = Promise.withResolvers();
  await page.route("**/react/recipes/tooltip/", async (route) => {
    const response = await route.fetch();
    const html = await response.text();
    const body = html.replace(
      '<section id="copy"',
      '<script src="/held-parser.js"></script>$&',
    );
    await route.fulfill({ response, body });
  });
  await page.route("**/held-parser.js", async (route) => {
    await released;
    await route.fulfill({ contentType: "text/javascript", body: "" });
  });
  await routePhotos(page);
  await page.goto("/react/recipes/tooltip/", { waitUntil: "commit" });
  await openContents(page);
  await toc.getByRole("link", { name: "Keyboard Shortcuts" }).click();
  await expect(page).toHaveURL(/#shortcuts$/);
  // The card of the last link clicked takes the focus, even when its section
  // arrives after the click.
  await toc.getByRole("link", { name: "Copy Feedback" }).click();
  await expect(page).toHaveURL(/#copy$/);
  await expect(page.getByRole("region", { name: "Copy Feedback" })).toHaveCount(
    0,
  );
  release(undefined);
  // The card takes focus once the page loads, which waits for resources such as
  // the example scripts and preview frames. On a slow runner, that can take
  // longer than the assertion timeout, so the wait uses the test budget.
  await page.waitForLoadState("load");
  await expect(getCard("Copy Feedback")).toBeFocused();
});

test("preview cards keep the docs page in place when a link in the frame scrolls to a heading", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await gotoAndSettle(page, "/react/recipes/table-of-contents/");
  const iframe = page.locator('iframe[title="Table of Contents"]');
  const frame = await waitForFrameHydration(iframe);
  const toc = frame.getByRole("navigation", { name: "On this page" });
  const pageScroll = await page.evaluate(() => window.scrollY);
  // The link scrolls every box around its heading into view, including the docs
  // page, which would move the card away.
  await toc.getByRole("link", { name: "Styling" }).click();
  await expect(toc.getByRole("link", { name: "Styling" })).toHaveAttribute(
    "aria-current",
    "location",
  );
  await expect(frame.locator("html")).not.toHaveJSProperty("scrollTop", 0);
  expect(await page.evaluate(() => window.scrollY)).toBe(pageScroll);
  await expect(iframe).toBeInViewport({ ratio: 0.9 });
  // A link to the heading in the URL scrolls to it again.
  await frame.locator("html").evaluate((element) => {
    element.scrollTop = 0;
  });
  await expect(toc.getByRole("link", { name: "Styling" })).not.toHaveAttribute(
    "aria-current",
  );
  await toc.getByRole("link", { name: "Styling" }).click();
  await expect(toc.getByRole("link", { name: "Styling" })).toHaveAttribute(
    "aria-current",
    "location",
  );
  await expect(frame.locator("html")).not.toHaveJSProperty("scrollTop", 0);
  expect(await page.evaluate(() => window.scrollY)).toBe(pageScroll);
});

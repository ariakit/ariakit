import { expect, onTestFinished, test } from "vitest";
import { page } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

// The page changes around an open popover here, often without an event that
// reports it. Each number follows from the pixels in the fixture and a 1280 by
// 720 viewport. Unless a test says otherwise, every anchor is 120 by 80, and
// every popover is 200 by 100 and 8px away from its anchor.

const anchor = page.getByRole("button", { name: "Anchor" });
const popover = page.getByRole("dialog", { name: "Details" });

async function showScenario(name: string) {
  await page.getByRole("combobox", { name: "Scenario" }).selectOptions(name);
}

function getPosition() {
  const { x, y } = getBox(popover);
  return [x, y];
}

async function expectPopoverAt(x: number, y: number) {
  await expect.poll(getPosition).toEqual([x, y]);
}

/**
 * Scrolls and waits for the scroll event, but not for the end of its frame.
 * There, an observer also reports that the anchor moved, which would hide that
 * the popover misses the event. For the same reason, don't poll after this.
 */
async function scrollFrame(
  target: Element | Window | null | undefined,
  y: number,
) {
  // A scroll in the middle of a frame reaches the observer before its event.
  await new Promise((resolve) => setTimeout(resolve));
  target?.scrollTo(0, y);
  // The scroll event comes just before this callback of the next frame.
  await flushFrames(1);
}

test("follows an anchor that a carousel hides and shows again", async () => {
  await page.getByRole("button", { name: "Photo 1" }).click();
  await expectPopoverAt(360, 388);
  // The slide moves the anchor by 300px, out of the visible part.
  await page.getByRole("button", { name: "Next slide" }).click();
  await expectPopoverAt(60, 388);
  await page.getByRole("button", { name: "Previous slide" }).click();
  await expectPopoverAt(360, 388);
});

test("follows its anchor when a banner moves it after the window grows", async () => {
  onTestFinished(() => page.viewport(1280, 720));
  await showScenario("Banner");
  await anchor.click();
  await expectPopoverAt(360, 288);
  await page.viewport(1400, 900);
  await page.getByRole("button", { name: "Show banner" }).click();
  await expectPopoverAt(360, 328);
});

test("follows an anchor in a web component in the frame that scrolls it", async () => {
  await showScenario("Web component");
  await anchor.click();
  await expectPopoverAt(360, 488);
  const host = page.getByRole("region", { name: "Web component" }).element();
  await scrollFrame(host.shadowRoot?.firstElementChild, 100);
  expect(getPosition()).toEqual([360, 388]);
});

test("hides when its anchor scrolls away on a wide right-to-left page", async () => {
  document.documentElement.dir = "rtl";
  await showScenario("Right-to-left board");
  await anchor.click();
  await expect.element(popover).toBeVisible();
  page.getByRole("region", { name: "Last column" }).element().scrollTo(0, 300);
  await expect.element(popover).not.toBeInTheDocument();
});

test("hides when an animated section hides its anchor", async () => {
  await showScenario("Animated section");
  await anchor.click();
  await expect.element(popover).toBeVisible();
  await page.getByRole("button", { name: "Section" }).click();
  await expect.element(popover).not.toBeInTheDocument();
});

test("follows an anchor that the page moves in a scroll listener", async () => {
  await showScenario("Scroll-aware toolbar");
  await anchor.click();
  await expectPopoverAt(360, 288);
  await scrollFrame(window, 200);
  expect(getPosition()).toEqual([360, 188]);
});

test("uses the space of a panel that grows right after it opens", async () => {
  await showScenario("Growing panel");
  await anchor.click();
  await expectPopoverAt(400, 288);
  // The panel ends at y 600, and the popover stays 8px away from that edge.
  await expect.poll(() => getBox(popover).height).toBe(304);
});

test("opens in a form with a control named matches", async () => {
  await showScenario("Search form");
  await anchor.click();
  await expectPopoverAt(400, 288);
});

test("stays open when the page removes the link that is its anchor", async () => {
  const errors: string[] = [];
  const onError = (event: ErrorEvent) => errors.push(event.message);
  window.addEventListener("error", onError);
  onTestFinished(() => window.removeEventListener("error", onError));

  await showScenario("Bookmarks");
  await page.getByRole("link", { name: "Bookmark" }).click();
  await expectPopoverAt(400, 288);
  await page.getByRole("button", { name: "Remove" }).click();
  await expect.element(page.getByRole("status")).toBeVisible();
  // No state tracks the updates that follow the new size of the popover. They
  // come in the next two frames.
  await flushFrames(3);
  await expect.element(popover).toHaveAttribute("data-open");
  expect(errors).toEqual([]);
});

test("stays in place when its padding depends on the placement", async () => {
  await showScenario("Pointer bridge");
  await anchor.click();
  await expect.element(popover).toBeVisible();
  // No state tells that the popover is still. It slides for 50ms after the
  // updates of the first frames. A popover that flips without end moves in each
  // frame or two, or after each slide.
  await flushFrames(10);
  const positions = new Set<string>();
  for (let i = 0; i < 20; i++) {
    positions.add(getPosition().join(" "));
    await flushFrames(1);
  }
  expect(positions.size).toBe(1);
});

test("goes straight to its anchor in an entry animation of its wrapper", async () => {
  await showScenario("Entry animation");
  await anchor.click();
  await expect.element(popover).toBeVisible();
  // The popover finds its position in the first frames, while the animation
  // moves, scales, and rotates it. No state tracks these updates.
  await flushFrames(3);
  const wrapper = popover.element().parentElement;
  for (const animation of wrapper?.getAnimations() ?? []) {
    animation.finish();
  }
  // The animation ends 10px below the usual place. Nothing updates the position
  // when it ends.
  expect(getPosition()).toEqual([360, 298]);
});

test("follows a point when the page sends a scroll event", async () => {
  await showScenario("Panned map");
  await page.getByRole("button", { name: "Show place" }).click();
  // The point is 20 by 20, so the popover starts 90px before it.
  await expectPopoverAt(310, 228);
  await page.getByRole("button", { name: "Pan" }).click();
  await expectPopoverAt(360, 228);
});

test("makes room for a larger arrow on the next update", async () => {
  await showScenario("Arrow size");
  await anchor.click();
  // Half of the arrow is between the anchor and the popover.
  await expectPopoverAt(360, 298);
  await page.getByRole("button", { name: "Larger arrow" }).click();
  // Nothing else changed, so only the arrow tells that this isn't a repeated
  // update.
  window.dispatchEvent(new Event("resize"));
  await expectPopoverAt(360, 308);
});

test("keeps its distance to the edges of a zoomed canvas on the next update", async () => {
  await showScenario("Zoomed canvas");
  await anchor.click();
  // The popover stays 20px away from the edge of the canvas at x 400.
  await expectPopoverAt(420, 288);
  await page.getByRole("button", { name: "Zoom out" }).click();
  // The zoom sends no event. In the canvas, only the distance to its edges
  // changed, because the 8px to the anchor scale with it and the 20px don't.
  window.dispatchEvent(new Event("resize"));
  await expectPopoverAt(420, 244);
});

test("ends at its anchor in a zoomed canvas when it grows from nothing", async () => {
  await showScenario("Zoomed canvas");
  await page.getByRole("button", { name: "Zoom out" }).click();
  await anchor.click();
  // The position is the one of the test above. The size tells that the popover
  // grew to the end.
  await expect
    .poll(() => getBox(popover))
    .toMatchObject({ x: 420, y: 244, width: 100, height: 50 });
});

// React logs an error for a synchronous render in an effect, and the test setup
// fails on errors in the console.
test("opens while its content sends resize events in effects", async () => {
  await showScenario("Resize report");
  await anchor.click();
  await expect.element(page.getByText("Item 4")).toBeVisible();
  await expectPopoverAt(400, 288);
});

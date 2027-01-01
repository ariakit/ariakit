import { expect, onTestFinished, test } from "vitest";
import { page, userEvent } from "vitest/browser";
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

// https://github.com/ariakit/ariakit/pull/9048#discussion_r5032077015
test("stays inside a panel that starts to clip in a scroll listener", async () => {
  await showScenario("Scroll-aware panel");
  await anchor.click();
  // The popover ends below the panel, which ends at y 450.
  await expectPopoverAt(450, 408);
  await scrollFrame(window, 200);
  expect(getPosition()).toEqual([450, 212]);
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
  // Nothing reports the new size of the arrow, so the page sends an event.
  window.dispatchEvent(new Event("resize"));
  await expectPopoverAt(360, 308);
});

// https://github.com/ariakit/ariakit/pull/9048#discussion_r5032077022
test("keeps its arrow off corners that get rounder in a small window", async () => {
  onTestFinished(() => page.viewport(1280, 720));
  await showScenario("Round corners");
  await anchor.click();
  // The arrow is 20px wide, starts 4px after the edge of the popover, and
  // points to the center of the anchor at x 512.
  await expectPopoverAt(498, 298);
  await page.viewport(1100, 720);
  // Now the arrow starts after the corner of 40px.
  await expectPopoverAt(462, 298);
});

// https://github.com/ariakit/ariakit/pull/9356#discussion_r5118753820
test("keeps its place and its width when its arrow needs it to move in a narrow panel", async () => {
  await showScenario("Help in a narrow panel");
  await anchor.click();
  const getLayout = () => {
    const { x, width } = getBox(popover);
    const arrow = getBox(popover.getByCss(".arrow"));
    return { x, width, arrowCenter: arrow.x + arrow.width / 2 };
  };
  // The arrow is 20px wide, starts 20px after the edge of the popover, and
  // points to the center of the anchor at x 512. The popover ends 8px before
  // the edge of the panel at x 720.
  const layout = { x: 482, width: 230, arrowCenter: 512 };
  await expect.poll(getLayout).toEqual(layout);
  for (let i = 0; i < 2; i += 1) {
    window.dispatchEvent(new Event("resize"));
    // Nothing tells that an update ended without a change.
    await flushFrames();
    expect(getLayout()).toEqual(layout);
  }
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

// https://github.com/ariakit/ariakit/issues/8411
test.each([
  {
    scenario: "Pressed button",
    height: 80,
    layout: { x: 528, y: 200, anchorWidth: "120px" },
  },
  {
    // The popover starts at x 360.5, which rounds up.
    scenario: "Pressed odd button",
    height: 41,
    layout: { x: 361, y: 249, anchorWidth: "121px" },
  },
  {
    // In the block, the popover starts at x -39.5 and y 49, and x rounds up.
    scenario: "Pressed odd button in a scaled block",
    height: 36.9,
    layout: { x: 364.9, y: 244.1, anchorWidth: "121px" },
  },
])(
  "stays in place while the user presses its anchor: $scenario",
  async ({ scenario, height, layout }) => {
    await showScenario(scenario);
    // The scaled block adds errors far below a tenth of a pixel.
    const round = (value: number) => Math.round(value * 10) / 10;
    const getLayout = () => {
      const { x, y } = getBox(popover);
      const style = getComputedStyle(popover.element());
      const anchorWidth = style.getPropertyValue("--popover-anchor-width");
      return { x: round(x), y: round(y), anchorWidth };
    };
    const layouts = new Set<string>();
    const addLayout = () => {
      if (!popover.query()?.hasAttribute("data-open")) return;
      layouts.add(JSON.stringify(getLayout()));
    };
    let frame = requestAnimationFrame(function onFrame() {
      addLayout();
      frame = requestAnimationFrame(onFrame);
    });
    onTestFinished(() => cancelAnimationFrame(frame));
    const press = async () => {
      await userEvent.pointer({ target: anchor, keys: "[MouseLeft>]" });
      await expect
        .poll(() => getBox(anchor).height)
        .toBeCloseTo(height * 0.94, 1);
    };

    // The popover opens while the button still grows back.
    await press();
    await userEvent.pointer("[/MouseLeft]");
    await expect.element(popover).toBeVisible();
    await expect.poll(() => getBox(anchor).height).toBeCloseTo(height, 1);
    await expect.poll(getLayout).toEqual(layout);

    await press();
    // No state tracks the updates that follow the last size of the button.
    await flushFrames();
    addLayout();
    await userEvent.pointer("[/MouseLeft]");
    await expect.element(popover).not.toBeInTheDocument();
    expect([...layouts]).toEqual([JSON.stringify(layout)]);
  },
);

// The scale of the card also applies to the popover, so the popover keeps its
// size in the card.
test.each(["Pressed card", "Pressed web component"])(
  "keeps its size in an anchor that shrinks with it: %s",
  async (scenario) => {
    await showScenario(scenario);
    const card = page.getByRole("group", { name: "Card" });
    await anchor.click();
    await expect.element(popover).toBeVisible();
    await expect.poll(() => getBox(card).width).toBe(300);
    const getWidth = () => popover.element().parentElement?.offsetWidth;
    await expect.poll(getWidth).toBe(300);
    await userEvent.pointer({ target: anchor, keys: "[MouseLeft>]" });
    onTestFinished(() => userEvent.pointer("[/MouseLeft]"));
    // 98% of 300px.
    await expect.poll(() => getBox(card).width).toBeCloseTo(294, 1);
    // No state tracks the updates that follow the last size of the card.
    await flushFrames();
    expect(getWidth()).toBe(300);
  },
);

test("hides when the visible part of a shrunk anchor scrolls away", async () => {
  await showScenario("Shrunk anchor in a panel");
  await anchor.click();
  await expect.element(popover).toBeVisible();
  // The anchor is 80px high, but the scale leaves only 20px to 60px visible.
  page.getByRole("region", { name: "Panel" }).element().scrollTo(0, 70);
  await expect.element(popover).not.toBeInTheDocument();
});

// The next tests use an anchor that covers y 500 to 580. The popover can use
// 484px above it, where it ends at y 492, and 124px below it. The popover is
// 40px high without its fruits, and 280px high with its 8 fruits.
const fruits = page.getByRole("dialog", { name: "Fruits" });
const fruitOptions = fruits.getByRole("option");
const fruitSearch = page.getByRole("combobox", { name: "Search fruits" });

/** Checks the edges of the popover after the updates that can follow. */
async function expectFruitsAt(edges: { top: number; bottom: number }) {
  const getEdges = () => {
    const { top, bottom } = getBox(fruits);
    return { top, bottom };
  };
  await expect.poll(getEdges).toEqual(edges);
  // The popover reads its size again in the next frame, and it can move once
  // more then. No state tracks these updates.
  await flushFrames(3);
  expect(getEdges()).toEqual(edges);
}

// https://github.com/ariakit/ariakit/issues/9342
test("stays above its anchor while a search filters its list", async () => {
  await showScenario("Filtered list");
  await page.getByRole("combobox", { name: "Fruit", exact: true }).click();
  await expectFruitsAt({ top: 212, bottom: 492 });
  await expect.element(fruitSearch).toHaveFocus();
  await userEvent.keyboard("b");
  await expect.element(fruitOptions).toHaveLength(1);
  await expectFruitsAt({ top: 422, bottom: 492 });
  await userEvent.keyboard("{Backspace}");
  await expect.element(fruitOptions).toHaveLength(8);
  await expectFruitsAt({ top: 212, bottom: 492 });
});

// https://github.com/ariakit/ariakit/issues/9342
test("opens with all of its list after a search", async () => {
  await showScenario("Filtered list");
  const select = page.getByRole("combobox", { name: "Fruit", exact: true });
  await select.click();
  await expectFruitsAt({ top: 212, bottom: 492 });
  await expect.element(fruitSearch).toHaveFocus();
  await userEvent.keyboard("b");
  await expect.element(fruitOptions).toHaveLength(1);
  // No state tracks the updates that follow the new size of the popover.
  await flushFrames(3);
  await userEvent.keyboard("{Backspace}");
  await expect.element(fruitOptions).toHaveLength(8);
  await userEvent.keyboard("{Escape}");
  await expect.element(fruits).not.toBeInTheDocument();
  await select.click();
  await expectFruitsAt({ top: 212, bottom: 492 });
});

// https://github.com/ariakit/ariakit/issues/9342
test("moves to the side where all of its list fits when the list loads", async () => {
  await showScenario("Loaded list");
  await page.getByRole("button", { name: "Fruits" }).click();
  await expectFruitsAt({ top: 588, bottom: 628 });
  await page.getByRole("button", { name: "Load fruits" }).click();
  await expect.element(page.getByText("Peach")).toBeVisible();
  await expectFruitsAt({ top: 212, bottom: 492 });
});

// https://github.com/ariakit/ariakit/issues/9342
test("starts from its placement again the next time it opens", async () => {
  await showScenario("Loaded list");
  const disclosure = page.getByRole("button", { name: "Fruits", exact: true });
  await disclosure.click();
  await page.getByRole("button", { name: "Load fruits" }).click();
  await expectFruitsAt({ top: 212, bottom: 492 });
  await page.getByRole("button", { name: "Clear fruits" }).click();
  await expectFruitsAt({ top: 452, bottom: 492 });
  await userEvent.keyboard("{Escape}");
  await expect.element(fruits).not.toBeInTheDocument();
  await disclosure.click();
  await expectFruitsAt({ top: 588, bottom: 628 });
});

// https://github.com/ariakit/ariakit/issues/9342
test("opens on the side where its list fits with its maximum height", async () => {
  await showScenario("Short list");
  await page.getByRole("button", { name: "Fruits" }).click();
  await expectFruitsAt({ top: 588, bottom: 708 });
});

// https://github.com/ariakit/ariakit/issues/9342
test("moves to the side with the most room when the window grows", async () => {
  onTestFinished(() => page.viewport(1280, 720));
  await showScenario("Long list");
  await page.getByRole("button", { name: "Fruits" }).click();
  await expectFruitsAt({ top: 24, bottom: 492 });
  await page.viewport(1280, 1300);
  await expectFruitsAt({ top: 588, bottom: 1276 });
});

// https://github.com/ariakit/ariakit/issues/9342
test("keeps its list at the end while the page scrolls", async () => {
  onTestFinished(() => window.scrollTo(0, 0));
  await showScenario("Long list in a panel");
  await page.getByRole("button", { name: "Fruits" }).click();
  await expectFruitsAt({ top: 588, bottom: 712 });
  const lastFruit = fruits.getByText("Peach");
  lastFruit.element().scrollIntoView({ block: "nearest" });
  await expect.element(lastFruit).toBeInViewport();
  for (let scrollTop = 4; scrollTop <= 40; scrollTop += 4) {
    window.scrollTo(0, scrollTop);
    // Each step must update the popover before the next one.
    await flushFrames(2);
  }
  await expectFruitsAt({ top: 548, bottom: 712 });
  await expect.element(lastFruit).toBeInViewport();
});

// https://github.com/ariakit/ariakit/issues/9342
test("moves to the side where its content fits when a smaller window wraps it", async () => {
  onTestFinished(() => page.viewport(1280, 720));
  await showScenario("Fruit cards");
  await page.getByRole("button", { name: "Fruits" }).click();
  await expectFruitsAt({ top: 588, bottom: 658 });
  await page.viewport(600, 720);
  await expectFruitsAt({ top: 352, bottom: 492 });
});

// https://github.com/ariakit/ariakit/issues/9342
test.each([
  { name: "a smaller anchor", button: "Compact button", top: 212 },
  // The content is as wide as what's inside the border of the anchor.
  { name: "a new border", button: "Outlined button", top: 352 },
])(
  "moves to the side where its content fits when $name wraps it",
  async ({ button, top }) => {
    await showScenario("Fruit cards with the same width");
    await page.getByRole("button", { name: "Fruits" }).click();
    await expectFruitsAt({ top: 588, bottom: 658 });
    await page.getByRole("button", { name: button }).click();
    await expectFruitsAt({ top, bottom: 492 });
  },
);

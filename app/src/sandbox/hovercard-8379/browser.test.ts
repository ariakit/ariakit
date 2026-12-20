import { invariant } from "@ariakit/utils";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { countAnimations } from "#app/test-utils/browser/ariakit-ui.ts";
import { center, movePointer } from "#app/test-utils/browser/pointer.ts";

// The default hide timeout. Nothing shows a pending hide.
const hideTimeout = 500;

function getTop(locator: Locator) {
  return locator.element().getBoundingClientRect().y;
}

// A hovercard scales in when it opens. Playwright retries a hover on an element
// that moves and scrolls the page before each retry, and a scroll resets
// Ariakit's hover intent and mouse movement state. A frame that loads after the
// page, such as a nested frame or a frame in a portal, can't set that state
// again. So the mouse moves inside a hovercard after it settles.
async function waitForOpen(card: Locator) {
  await expect.element(card).toBeVisible();
  await expect.poll(() => countAnimations(card)).toBe(0);
}

// Moves the mouse to the empty page beside the hovercards, on the side that has
// room in the viewport. A point off screen would get no mouse move.
async function moveBeside(button: Locator, ...cards: Locator[]) {
  // The button lies inside the iframe, but pointer coordinates use the page.
  const frame = button.element().ownerDocument.defaultView?.frameElement;
  invariant(frame, "The button has no frame.");
  const rect = frame.getBoundingClientRect();
  const point = center(button);
  const from = {
    x: rect.x + frame.clientLeft + point.x,
    y: rect.y + frame.clientTop + point.y,
  };
  const boxes = cards.map((card) => card.element().getBoundingClientRect());
  const [firstBox] = boxes;
  invariant(firstBox, "The hovercard has no bounding box.");
  const left = Math.min(...boxes.map((cardBox) => cardBox.left));
  const right = Math.max(...boxes.map((cardBox) => cardBox.right));
  const x = right + 40 < window.innerWidth ? right + 40 : left - 40;
  invariant(x > 0, "There's no room beside the hovercards.");
  const y = firstBox.y + firstBox.height / 2;
  await movePointer(from, { x, y }, 5);
}

// Scrolls the sidebar by script until the anchor is out of view. A scroll by
// script doesn't move the mouse, though WebKit then sends a mousemove where the
// mouse rests, which could hide a hovercard only after the hide timeout. The
// hovercard follows its anchor on scroll, and the hidden anchor check runs in
// that same position update, so this waits until the card moves.
async function scrollAnchorOut(
  sidebar: Locator,
  anchor: Locator,
  card: Locator,
) {
  const cardTop = getTop(card);
  sidebar.element().scrollBy({ top: 200 });
  await expect.element(anchor).not.toBeInViewport();
  await expect.poll(() => getTop(card)).not.toBe(cardTop);
}

// https://github.com/ariakit/ariakit/issues/8379
test("keep the hovercard open while the mouse moves in a frame inside it", async () => {
  const card = page.getByRole("dialog", { name: "Button" });
  const preview = page.frameLocator(
    page.getByCss("iframe[title='Button preview']"),
  );
  await page.getByRole("link", { name: "Button" }).hover();
  await waitForOpen(card);
  // A real mouse crosses the hovercard before it enters the frame.
  await card.getByRole("heading", { name: "Button" }).hover();
  await preview.getByRole("button", { name: "Preview button" }).hover();
  await preview.getByText("Section 1").hover();
  // A mouse move outside the hovercard hides it after the hide timeout, which
  // nothing shows while it's pending.
  await new Promise((resolve) => setTimeout(resolve, hideTimeout));
  await expect.element(card).toHaveAttribute("data-open");
});

// https://github.com/ariakit/ariakit/issues/8379
test("keep the hovercard open while the mouse moves in a nested frame inside it", async () => {
  const card = page.getByRole("dialog", { name: "Button" });
  const preview = page.frameLocator(
    page.getByCss("iframe[title='Button preview']"),
  );
  const nested = page.frameLocator(preview.getByTitle("Nested preview"));
  await page.getByRole("link", { name: "Button" }).hover();
  await waitForOpen(card);
  // A real mouse crosses the hovercard and the outer frame before it enters the
  // nested frame.
  await card.getByRole("heading", { name: "Button" }).hover();
  await preview.getByRole("button", { name: "Preview button" }).hover();
  await nested.getByRole("button", { name: "Nested button" }).hover();
  await nested
    .getByRole("button", { name: "Nested button" })
    .hover({ position: { x: 4, y: 4 } });
  // A mouse move outside the hovercard hides it after the hide timeout, which
  // nothing shows while it's pending.
  await new Promise((resolve) => setTimeout(resolve, hideTimeout));
  await expect.element(card).toHaveAttribute("data-open");
});

// https://github.com/ariakit/ariakit/issues/8379
test("keep a hovercard open while the mouse moves in a frame inside a nested hovercard", async () => {
  const card = page.getByRole("dialog", { name: "Overlays" });
  const nestedCard = page.getByRole("dialog", { name: "Dialog" });
  const preview = page.frameLocator(
    page.getByCss("iframe[title='Dialog preview']"),
  );
  await page.getByRole("link", { name: "Overlays" }).hover();
  await waitForOpen(card);
  await card.getByRole("link", { name: "Dialog" }).hover();
  await waitForOpen(nestedCard);
  // A real mouse crosses the nested hovercard before it enters the frame.
  await nestedCard.getByRole("heading", { name: "Dialog" }).hover();
  await preview.getByRole("button", { name: "Dialog button" }).hover();
  await preview
    .getByRole("button", { name: "Dialog button" })
    .hover({ position: { x: 4, y: 4 } });
  // A mouse move outside the hovercards hides them after the hide timeout,
  // which nothing shows while it's pending.
  await new Promise((resolve) => setTimeout(resolve, hideTimeout));
  await expect.element(card).toHaveAttribute("data-open");
  await expect.element(nestedCard).toHaveAttribute("data-open");
});

// https://github.com/ariakit/ariakit/issues/8379
test("keep the hovercard open while focus is in a frame inside it", async () => {
  const card = page.getByRole("dialog", { name: "Button" });
  const preview = page.frameLocator(
    page.getByCss("iframe[title='Button preview']"),
  );
  await page.getByRole("link", { name: "Button" }).hover();
  await waitForOpen(card);
  await card.getByRole("heading", { name: "Button" }).hover();
  const button = preview.getByRole("button", { name: "Preview button" });
  await button.click();
  await expect.element(button).toHaveFocus();
  await moveBeside(button, card);
  // A mouse move outside the hovercard hides it after the hide timeout, which
  // nothing shows while it's pending.
  await new Promise((resolve) => setTimeout(resolve, hideTimeout));
  await expect.element(card).toHaveAttribute("data-open");
});

// https://github.com/ariakit/ariakit/issues/8379
test("keep a hovercard open while focus is in a frame inside a nested hovercard", async () => {
  const card = page.getByRole("dialog", { name: "Overlays" });
  const nestedCard = page.getByRole("dialog", { name: "Dialog" });
  const preview = page.frameLocator(
    page.getByCss("iframe[title='Dialog preview']"),
  );
  await page.getByRole("link", { name: "Overlays" }).hover();
  await waitForOpen(card);
  await card.getByRole("link", { name: "Dialog" }).hover();
  await waitForOpen(nestedCard);
  await nestedCard.getByRole("heading", { name: "Dialog" }).hover();
  const button = preview.getByRole("button", { name: "Dialog button" });
  await button.click();
  await expect.element(button).toHaveFocus();
  await moveBeside(button, card, nestedCard);
  // A mouse move outside the hovercards hides them after the hide timeout,
  // which nothing shows while it's pending.
  await new Promise((resolve) => setTimeout(resolve, hideTimeout));
  await expect.element(card).toHaveAttribute("data-open");
  await expect.element(nestedCard).toHaveAttribute("data-open");
});

// https://github.com/ariakit/ariakit/issues/8379
test("keep the hovercard open when its anchor scrolls out of view while focus is in a frame inside it", async () => {
  const anchor = page.getByRole("link", { name: "Docs" });
  const card = page.getByRole("dialog", { name: "Docs" });
  const preview = page.frameLocator(
    page.getByCss("iframe[title='Docs preview']"),
  );
  await anchor.hover();
  await waitForOpen(card);
  await card.getByRole("heading", { name: "Docs" }).hover();
  await preview.getByRole("button", { name: "Docs button" }).click();
  await expect
    .element(preview.getByRole("button", { name: "Docs button" }))
    .toHaveFocus();
  await scrollAnchorOut(
    page.getByRole("region", { name: "Sidebar" }),
    anchor,
    card,
  );
  // A close would render in the frame after that position update, and nothing
  // else shows that it didn't happen.
  await flushFrames();
  await expect.element(card).toHaveAttribute("data-open");
});

// https://github.com/ariakit/ariakit/issues/8379
test("keep a hovercard open when its anchor scrolls out of view while focus is in a frame inside a nested hovercard", async () => {
  const anchor = page.getByRole("link", { name: "Docs" });
  const card = page.getByRole("dialog", { name: "Docs" });
  const nestedCard = page.getByRole("dialog", { name: "Guides" });
  const preview = page.frameLocator(
    page.getByCss("iframe[title='Guides preview']"),
  );
  await anchor.hover();
  await waitForOpen(card);
  await card.getByRole("link", { name: "Guides" }).hover();
  await waitForOpen(nestedCard);
  await nestedCard.getByRole("heading", { name: "Guides" }).hover();
  await preview.getByRole("button", { name: "Guides button" }).click();
  await expect
    .element(preview.getByRole("button", { name: "Guides button" }))
    .toHaveFocus();
  await scrollAnchorOut(
    page.getByRole("region", { name: "Sidebar" }),
    anchor,
    card,
  );
  // A close would render in the frame after that position update, and nothing
  // else shows that it didn't happen.
  await flushFrames();
  await expect.element(card).toHaveAttribute("data-open");
});

// https://github.com/ariakit/ariakit/issues/8379
test("hide the hovercard when the mouse moves in a frame outside it", async () => {
  const card = page.getByRole("dialog", { name: "Button" });
  const outside = page.frameLocator(
    page.getByCss("iframe[title='Outside preview']"),
  );
  await page.getByRole("link", { name: "Button" }).hover();
  await waitForOpen(card);
  await card.getByRole("heading", { name: "Button" }).hover();
  await outside.getByRole("button", { name: "Outside button" }).hover();
  await expect.element(card).not.toBeInTheDocument();
});

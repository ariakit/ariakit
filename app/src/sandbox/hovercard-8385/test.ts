import { invariant } from "@ariakit/utils";
import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { countAnimations } from "#app/test-utils/browser/ariakit-ui.ts";
import { center, movePointer } from "#app/test-utils/browser/pointer.ts";

// The default hide timeout. Nothing shows a pending hide.
const hideTimeout = 500;

// The maximum size of the notes box in the sandbox.
const notesMaxSize = { width: 320, height: 160 };

function getSize(locator: Locator) {
  const box = locator.element().getBoundingClientRect();
  return { width: Math.round(box.width), height: Math.round(box.height) };
}

// Moves the mouse past the bottom-right corner of the hovercards by the
// distance on each axis.
async function moveBeyond(
  from: ReturnType<typeof center>,
  cards: Locator[],
  distance: number,
) {
  const boxes = cards.map((card) => card.element().getBoundingClientRect());
  const right = Math.max(...boxes.map((box) => box.right));
  const bottom = Math.max(...boxes.map((box) => box.bottom));
  const x = right + distance;
  const y = bottom + distance;
  // A point off screen would get no mouse move.
  invariant(x < window.innerWidth, "There's no room beside the hovercards.");
  invariant(y < window.innerHeight, "There's no room below the hovercards.");
  await movePointer(from, { x, y }, 10);
  return { x, y };
}

// A hovercard scales in when it opens, and Playwright retries a hover on an
// element that moves, so the mouse moves inside a hovercard after it settles.
async function openHovercard(anchor: Locator, card: Locator) {
  anchor.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await anchor.hover();
  await expect.element(card).toHaveAttribute("data-open");
  await expect.poll(() => countAnimations(card)).toBe(0);
}

// Presses the mouse button on the resize grip in the bottom-right corner of the
// box. The press doesn't move focus.
async function pressResizeGrip(from: Locator, box: Locator) {
  const { right, bottom } = box.element().getBoundingClientRect();
  const grip = { x: right - 3, y: bottom - 3 };
  await movePointer(center(from), grip, 5);
  await userEvent.pointer("[MouseLeft>]");
  return grip;
}

// https://github.com/ariakit/ariakit/issues/8385
test("keep the hovercard open while a drag on a resize grip inside it goes past its edge", async () => {
  const card = page.getByRole("dialog", { name: "Profile" });
  const anchor = page.getByRole("link", { name: "Profile" });
  await openHovercard(anchor, card);
  const notes = card.getByRole("region", { name: "Notes" });
  const grip = await pressResizeGrip(anchor, notes);
  // The box grows the hovercard by 64px on each axis on the way.
  const end = await moveBeyond(grip, [card], 120);
  // The box stops at its maximum size, so the mouse is past the hovercard.
  await expect.poll(() => getSize(notes)).toEqual(notesMaxSize);
  // A mouse move outside the hovercard hides it after the hide timeout, which
  // nothing shows while it's pending.
  await new Promise((resolve) => setTimeout(resolve, hideTimeout));
  await expect.element(card).toHaveAttribute("data-open");
  await userEvent.pointer("[/MouseLeft]");
  await moveBeyond(end, [card], 40);
  await expect.element(card, { timeout: 2000 }).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/8385
test("keep the hovercards open while a drag on a resize grip inside a nested hovercard goes past their edges", async () => {
  const card = page.getByRole("dialog", { name: "Team" });
  const nestedCard = page.getByRole("dialog", { name: "Member" });
  await openHovercard(page.getByRole("link", { name: "Team" }), card);
  const anchor = card.getByRole("link", { name: "Member" });
  await openHovercard(anchor, nestedCard);
  const notes = nestedCard.getByRole("region", { name: "Notes" });
  const grip = await pressResizeGrip(anchor, notes);
  // The box grows the nested hovercard by 64px on each axis on the way.
  const end = await moveBeyond(grip, [card, nestedCard], 120);
  // The box stops at its maximum size, so the mouse is past the hovercards.
  await expect.poll(() => getSize(notes)).toEqual(notesMaxSize);
  // A mouse move outside the hovercards hides them after the hide timeout,
  // which nothing shows while it's pending.
  await new Promise((resolve) => setTimeout(resolve, hideTimeout));
  await expect.element(nestedCard).toHaveAttribute("data-open");
  await expect.element(card).toHaveAttribute("data-open");
  await userEvent.pointer("[/MouseLeft]");
  await moveBeyond(end, [card, nestedCard], 40);
  await expect.element(nestedCard).not.toBeInTheDocument();
  await expect.element(card, { timeout: 2000 }).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/8385
test("hide the hovercard while a press that started outside it lasts", async () => {
  const card = page.getByRole("dialog", { name: "Profile" });
  const anchor = page.getByRole("link", { name: "Profile" });
  await openHovercard(anchor, card);
  const end = await moveBeyond(center(anchor), [card], 40);
  await userEvent.pointer("[MouseLeft>]");
  await moveBeyond(end, [card], 80);
  await expect.element(card, { timeout: 2000 }).not.toBeInTheDocument();
  await userEvent.pointer("[/MouseLeft]");
});

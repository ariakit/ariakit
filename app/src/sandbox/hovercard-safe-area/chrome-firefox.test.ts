import { expect, onTestFinished, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { countAnimations } from "#app/test-utils/browser/ariakit-ui.ts";
import { center, movePointer } from "#app/test-utils/browser/pointer.ts";

// The default hide timeout. Nothing shows a pending hide.
const hideTimeout = 500;

// The time without mouse moves after which the safe area ends.
const restDelay = 50;

// Holds the clock that the hovercard uses to tell a stop from a slow move, and
// its show and hide timeouts. On a busy machine, the moves can be so far apart
// that they count as a stop, or reach the hovercard after the hide timeout.
function holdHoverClock() {
  vi.useFakeTimers({ toFake: ["performance", "setTimeout", "clearTimeout"] });
  // Vitest advances fake timers with this function, in real time, while a
  // pointer command runs. The tests use the async one.
  const advance = vi.spyOn(vi, "advanceTimersByTime").mockReturnValue(vi);
  onTestFinished(() => {
    advance.mockRestore();
    vi.useRealTimers();
  });
}

// Moves the mouse straight down from the first link's center to the vertical
// center of the target. The second link is on the way, between the first link
// and its hovercard.
async function moveDownTo(from: ReturnType<typeof center>, to: Locator) {
  const end = { x: from.x, y: center(to).y };
  await movePointer(from, end, 5);
  return end;
}

// A hovercard scales in when it opens, so the mouse moves toward it after it
// settles.
async function openHovercard(anchor: Locator, card: Locator) {
  await anchor.hover();
  await expect.element(card).toHaveAttribute("data-open");
  await expect.poll(() => countAnimations(card)).toBe(0);
}

test("a mouse that stops on another link on the way to the hovercard shows that link's hovercard", async () => {
  const firstLink = page.getByRole("link", { name: "First article" });
  const firstCard = page.getByRole("dialog", { name: "First article" });
  const secondLink = page.getByRole("link", { name: "Second article" });
  const secondCard = page.getByRole("dialog", { name: "Second article" });
  await openHovercard(firstLink, firstCard);
  await moveDownTo(center(firstLink), secondLink);
  await expect.element(firstCard).not.toBeInTheDocument();
  await expect.element(secondCard).toHaveAttribute("data-open");
});

// https://github.com/ariakit/ariakit/pull/8488#discussion_r4606594227
test("a key press while the mouse stops on the way to the hovercard still hides it", async () => {
  const firstLink = page.getByRole("link", { name: "First article" });
  const firstCard = page.getByRole("dialog", { name: "First article" });
  const secondLink = page.getByRole("link", { name: "Second article" });
  await openHovercard(firstLink, firstCard);
  await moveDownTo(center(firstLink), secondLink);
  // The key press usually lands before the stop ends the safe area. After it,
  // the mouse no longer counts as moving.
  await userEvent.keyboard("{Shift}");
  await expect.element(firstCard).not.toBeInTheDocument();
});

test("a short stop on the way to the hovercard keeps it open when the mouse reaches it", async () => {
  const firstLink = page.getByRole("link", { name: "First article" });
  const firstCard = page.getByRole("dialog", { name: "First article" });
  const secondLink = page.getByRole("link", { name: "Second article" });
  const secondCard = page.getByRole("dialog", { name: "Second article" });
  await openHovercard(firstLink, firstCard);
  holdHoverClock();
  const stop = await moveDownTo(center(firstLink), secondLink);
  // The stop ends the safe area in the next frame. The hovercard would hide at
  // once if a stop hid it, and no state shows that the safe area ended.
  await vi.advanceTimersByTimeAsync(restDelay);
  await flushFrames();
  await expect.element(firstCard).toHaveAttribute("data-open");
  await moveDownTo(stop, firstCard);
  // The pending hide would hide the hovercard after the hide timeout, and no
  // state shows a pending hide.
  await vi.advanceTimersByTimeAsync(hideTimeout);
  await expect.element(firstCard).toHaveAttribute("data-open");
  await expect.element(secondCard).not.toBeInTheDocument();
});

test("a mouse that moves through another link to the hovercard keeps it open", async () => {
  const firstLink = page.getByRole("link", { name: "First article" });
  const firstCard = page.getByRole("dialog", { name: "First article" });
  const secondCard = page.getByRole("dialog", { name: "Second article" });
  await openHovercard(firstLink, firstCard);
  holdHoverClock();
  await moveDownTo(center(firstLink), firstCard);
  // The hovercard would hide after the hide timeout, and no state shows a
  // pending hide.
  await vi.advanceTimersByTimeAsync(hideTimeout);
  await expect.element(firstCard).toHaveAttribute("data-open");
  await expect.element(secondCard).not.toBeInTheDocument();
});

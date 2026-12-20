import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { examples, setChecked } from "#app/test-utils/browser.ts";
import {
  afterPaint,
  setTravelTime,
  SLOW_TRAVEL,
  getControl,
  getHoverBoxOpacity,
} from "./browser.test-helper.ts";

// The hover box is presentation with aria-hidden, so it has no accessible name.
// This probe reads it from the DOM and compares it with the box of the hovered
// item. It returns null while the hover box is hidden.
function getHoverBoxOffset(item: Locator) {
  const element = item.element();
  const control = element.closest(".ui-control");
  const group = control?.closest(".ui-glider-group");
  const box = group?.querySelector(".ui-glider-box.ui-hovered");
  if (!control || !box) return Number.POSITIVE_INFINITY;
  if (box.closest(".ui-glider-track[data-hidden]")) return null;
  const itemRect = control.getBoundingClientRect();
  const boxRect = box.getBoundingClientRect();
  return Math.max(
    Math.abs(itemRect.left - boxRect.left),
    Math.abs(itemRect.top - boxRect.top),
    Math.abs(itemRect.width - boxRect.width),
    Math.abs(itemRect.height - boxRect.height),
  );
}

// WebKit can send a mousemove after a scroll under a resting pointer, so this
// hover test runs in Chrome and Firefox only.
test(
  "moves the hover box to the hovered item",
  examples("Hover glider"),
  async () => {
    const box = page.getByRole("article");
    const grid = box.getByRole("radio", { name: "Grid" });
    const board = box.getByRole("radio", { name: "Board" });
    grid.element().scrollIntoView({ block: "nearest", inline: "nearest" });
    await grid.hover();
    await expect.poll(() => getHoverBoxOffset(grid)).toBeLessThan(0.5);
    await board.hover();
    await expect.poll(() => getHoverBoxOffset(board)).toBeLessThan(0.5);
    await userEvent.pointer({ coords: { x: 0, y: 0 } });
    await expect.poll(() => getHoverBoxOffset(board)).toBeNull();
  },
);

// The hover box paints the hover surface of the items, so the content of an
// item, such as a badge, waits for the box and changes state at its edge.
test(
  "shows the hovered item in the idle state until the hover box reaches it",
  examples("Icons and a badge"),
  async () => {
    // The slow travel time keeps the box away from the item long enough to
    // observe the masked state.
    await setTravelTime(SLOW_TRAVEL);
    const box = page.getByRole("article");
    // The text of a card covers its radio, so the pointer goes to the card.
    const grid = box.getByRole("radio", { name: "Grid" });
    const board = box.getByRole("radio", { name: /^Board/ });
    // The group scrolls to show Board, which would move the items under the
    // pointer between the two hovers.
    getControl(board).scrollIntoView({ block: "nearest", inline: "nearest" });
    await userEvent.hover(getControl(grid));
    await expect.poll(() => getHoverBoxOffset(grid)).toBeLessThan(0.5);
    // A box that fades in shows the items behind it, so the items change their
    // own content at once until the box is fully shown.
    await expect.poll(() => getHoverBoxOpacity(grid)).toBe("1");
    await userEvent.hover(getControl(board));
    await expect
      .element(getControl(board))
      .toHaveAttribute("data-glider-masked");
    await expect
      .element(getControl(board))
      .not.toHaveAttribute("data-glider-masked");
    await expect.poll(() => getHoverBoxOffset(board)).toBeLessThan(0.5);
  },
);

test(
  "keeps the content of the item under the selected box while the hover box leaves it",
  examples("Hover glider"),
  async () => {
    await setTravelTime(SLOW_TRAVEL);
    const box = page.getByRole("article");
    await expect
      .element(box.getByRole("radio", { name: "List" }))
      .toBeChecked();
    // The text of a card covers its radio, so the pointer goes to the card.
    const list = box.getByRole("radio", { name: "List" });
    const grid = box.getByRole("radio", { name: "Grid" });
    getControl(list).scrollIntoView({ block: "nearest", inline: "nearest" });
    await userEvent.hover(getControl(list));
    await expect.poll(() => getHoverBoxOffset(list)).toBeLessThan(0.5);
    await expect.poll(() => getHoverBoxOpacity(list)).toBe("1");
    await userEvent.hover(getControl(grid));
    await expect
      .element(getControl(grid))
      .toHaveAttribute("data-glider-masked");
    // The selected box paints over the hover box and its copies, so a mask
    // would hide the content of List under it. The travel masks both items at
    // once, and a wrong mask would go with the travel, so this read doesn't
    // retry.
    expect(getControl(list)).not.toHaveAttribute("data-glider-masked");
  },
);

// A focused tab that isn't selected paints its own surface: a flat tab on
// itself, and a folder tab on a pseudo-element.
for (const [name, steps] of [
  ["Flat", 2],
  ["Folder two", 4],
] as const) {
  test(
    `keeps the content of the focused ${name} tab while the hover box leaves it`,
    examples("Focus without selection"),
    async () => {
      await setTravelTime(SLOW_TRAVEL);
      const tabList = page.getByRole("tablist", {
        name: "Focus without selection",
      });
      // The arrow keys move the focus without selecting a tab.
      tabList.getByRole("tab", { name: "Folder" }).element().focus();
      for (let step = 0; step < steps; step++) {
        await userEvent.keyboard("{ArrowRight}");
      }
      const focusedTab = tabList.getByRole("tab", { name });
      await expect.element(focusedTab).toHaveFocus();
      await expect
        .element(focusedTab)
        .toHaveAttribute("aria-selected", "false");
      const brandTab = tabList.getByRole("tab", { name: "Brand" });
      // A scroll to show a tab would move the tabs under the pointer between
      // the two hovers.
      brandTab
        .element()
        .scrollIntoView({ block: "nearest", inline: "nearest" });
      focusedTab
        .element()
        .scrollIntoView({ block: "nearest", inline: "nearest" });
      await focusedTab.hover();
      await expect.poll(() => getHoverBoxOffset(focusedTab)).toBeLessThan(0.5);
      await expect.poll(() => getHoverBoxOpacity(focusedTab)).toBe("1");
      await brandTab.hover();
      await expect.element(brandTab).toHaveAttribute("data-glider-masked");
      // The surface of the focused tab would cover its copies, which sit behind
      // it. The travel masks both tabs at once, so this read doesn't retry.
      expect(
        focusedTab.element().getAttribute("data-glider-masked"),
      ).toBeNull();
    },
  );
}

test(
  "starts the hover box on the item under the pointer",
  examples("Hover glider"),
  async () => {
    const hydrated = page.getByRole("checkbox", { name: /^Hydrated/ });
    await setChecked(hydrated, false);
    const box = page.getByRole("article");
    const grid = box.getByRole("radio", { name: "Grid" });
    grid.element().scrollIntoView({ block: "nearest", inline: "nearest" });
    await grid.hover();
    // The keyboard turns the glider on, so the pointer stays over Grid and
    // sends no new pointerover event.
    hydrated.element().focus();
    await userEvent.keyboard("{Space}");
    await expect.element(hydrated).toBeChecked();
    await expect.poll(() => getHoverBoxOffset(grid)).toBeLessThan(0.5);
  },
);

// Chrome and Firefox show the travel of the box at the time of the last frame,
// so the glider moves its travels to the time since they started.
test(
  "keeps the box in its window when the item that it travels to grows",
  examples("A count that changes"),
  async () => {
    await setTravelTime(SLOW_TRAVEL);
    // The box and its window are presentation, so this probe reads them from
    // the DOM. A card shows the badge on Board while the box travels there, so
    // Board grows in its place, and the box gets a new size but no new travel.
    const article = page.getByRole("article");
    const board = article
      .getByRole("radio", { name: "Board" })
      .element() as HTMLInputElement;
    const addCard = article
      .getByRole("button", { name: "Add a card" })
      .element() as HTMLButtonElement;
    const box = article
      .getByCss('.ui-glider-box[data-selected="true"]')
      .element();
    const boxWindow = article.getByCss(".ui-glider-window").first().element();
    board.click();
    for (let frame = 0; frame < 2; frame++) {
      await afterPaint();
    }
    addCard.click();
    const gaps: number[] = [];
    for (let frame = 0; frame < 5; frame++) {
      await afterPaint();
      const boxLeft = box.getBoundingClientRect().left;
      gaps.push(Math.abs(boxLeft - boxWindow.getBoundingClientRect().left));
    }
    expect(gaps).toHaveLength(5);
    expect(Math.max(...gaps)).toBeLessThan(1);
  },
);

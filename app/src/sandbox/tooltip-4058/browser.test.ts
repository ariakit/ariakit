import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

// These tests scroll by script. A scroll by script counts like any other, and
// it sends no mouse events that could hide a popup for another reason.
function scrollBy(element: Locator, left: number, top: number) {
  element.element().scrollBy({ left, top });
}

function getTop(locator: Locator) {
  return locator.element().getBoundingClientRect().y;
}

// Each popup follows its anchor on scroll, and the anchor check runs in that
// same position update. So a popup that moved has run the check.
async function expectToFollowAnchor(popup: Locator, top: number) {
  await expect.poll(() => getTop(popup)).not.toBe(top);
}

// https://github.com/ariakit/ariakit/issues/4058
test("hide a tooltip opened by focus when an outer container hides its anchor", async () => {
  const region = page.getByRole("region", { name: "Formatting" });
  const button = page.getByRole("button", { name: "Bold" });
  const tooltip = page.getByRole("tooltip", { name: "Bold text" });

  region.element().focus();
  await userEvent.tab();
  await expect.element(button).toHaveFocus();
  await expect.element(tooltip).toBeVisible();
  // The outer panel hides the whole row, while the row itself doesn't scroll.
  scrollBy(region, 0, 200);
  await expect.element(button).not.toBeInViewport();
  await expect.element(tooltip).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/4058
test("hide a tooltip when a sideways scroll hides its anchor", async () => {
  const tooltip = page.getByRole("tooltip", { name: "Bold text" });

  page.getByRole("region", { name: "Formatting" }).element().focus();
  await userEvent.tab();
  await expect.element(tooltip).toBeVisible();
  scrollBy(page.getByRole("group", { name: "Text styles" }), 1000, 0);
  await expect
    .element(page.getByRole("button", { name: "Bold" }))
    .not.toBeInViewport();
  await expect.element(tooltip).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/4058
test("keep a tooltip open while its anchor is partly visible", async () => {
  const panel = page.getByRole("region", { name: "Formatting" });
  const anchor = page.getByRole("button", { name: "Bold" });
  const tooltip = page.getByRole("tooltip", { name: "Bold text" });
  panel.element().focus();
  await userEvent.tab();
  await expect.element(tooltip).toBeVisible();
  const anchorBox = anchor.element().getBoundingClientRect();
  const panelTop =
    panel.element().getBoundingClientRect().top + panel.element().clientTop;
  const tooltipTop = getTop(tooltip);
  // Hide the top half of the anchor.
  scrollBy(panel, 0, anchorBox.y - panelTop + anchorBox.height / 2);
  await expect.element(anchor).toBeInViewport();
  await expect.element(anchor).not.toBeInViewport({ ratio: 0.9 });
  await expectToFollowAnchor(tooltip, tooltipTop);
  // The tooltip would close in the render after that position update.
  await flushFrames();
  await expect.element(tooltip).toHaveAttribute("data-open");
});

// https://github.com/ariakit/ariakit/issues/4058
test("keep a tooltip open when a page scroll moves its anchor out of the window", async () => {
  const button = page.getByRole("button", { name: "Share" });

  await userEvent.tab();
  await expect.element(button).toHaveFocus();
  const tooltip = page.getByRole("tooltip", { name: "Share this page" });
  await expect.element(tooltip).toBeVisible();
  window.scrollBy(0, 2000);
  await expect.element(button).not.toBeInViewport();
  // The page scroll moves the tooltip with the anchor, so nothing shows that
  // the position update ran. It runs on the scroll event, before the next
  // frame, and the close would render in the frame after it.
  await flushFrames();
  await expect.element(tooltip).toHaveAttribute("data-open");
});

test("keep a tooltip open with hideWhenAnchorHidden set to false", async () => {
  const panel = page.getByRole("region", { name: "Archive" });
  const tooltip = page.getByRole("tooltip", { name: "Move to archive" });
  panel.element().focus();
  await userEvent.tab();
  await expect.element(tooltip).toBeVisible();
  const tooltipTop = getTop(tooltip);
  scrollBy(panel, 0, 200);
  await expect
    .element(page.getByRole("button", { name: "Archive" }))
    .not.toBeInViewport();
  await expectToFollowAnchor(tooltip, tooltipTop);
  // A close would render in the frame after that position update, and nothing
  // else shows that it didn't happen.
  await flushFrames();
  await expect.element(tooltip).toHaveAttribute("data-open");
});

test("keep a hovercard open while focus is inside it", async () => {
  const button = page.getByRole("button", { name: "Follow" });

  const anchor = page.getByRole("link", { name: "@ariakit" });
  const card = page.getByRole("dialog", { name: "Ariakit" });
  // Ariakit resets hover intent on scroll, so the anchor must be in view before
  // the pointer moves to it.
  anchor.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await anchor.hover();
  await expect.element(card).toBeVisible();
  await button.click();
  await expect.element(button).toHaveFocus();
  const cardTop = getTop(card);
  scrollBy(page.getByRole("region", { name: "Contributors" }), 0, 200);
  await expect.element(anchor).not.toBeInViewport();
  await expectToFollowAnchor(card, cardTop);
  // A close would render in the frame after that position update, and nothing
  // else shows that it didn't happen.
  await flushFrames();
  await expect.element(card).toHaveAttribute("data-open");
});

test("keep a hovercard open while focus is in a web component in a nested popover in a shadow root", async () => {
  const anchor = page.getByRole("link", { name: "@ariakit" });
  const card = page.getByRole("dialog", { name: "Ariakit" });
  // Ariakit resets hover intent on scroll, so the anchor must be in view before
  // the pointer moves to it.
  anchor.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await anchor.hover();
  await expect.element(card).toBeVisible();
  // The popover renders in an overlay layer inside a shadow root, outside the
  // hovercard element. The pointer stays on the hovercard, so the keyboard
  // moves focus in the popover.
  await page.getByRole("button", { name: "Share profile" }).click();
  await expect
    .poll(() =>
      page
        .getByRole("dialog", { name: "Share profile" })
        .element()
        .matches(":focus"),
    )
    .toBe(true);
  // The button is in the shadow root of a web component.
  await userEvent.tab();
  await expect
    .poll(() =>
      page
        .getByRole("button", { name: "Copy link" })
        .element()
        .matches(":focus"),
    )
    .toBe(true);
  const cardTop = getTop(card);
  scrollBy(page.getByRole("region", { name: "Contributors" }), 0, 200);
  await expect.element(anchor).not.toBeInViewport();
  await expectToFollowAnchor(card, cardTop);
  // A close would render in the frame after that position update, and nothing
  // else shows that it didn't happen.
  await flushFrames();
  await expect.element(card).toHaveAttribute("data-open");
});

test("keep a hovercard open while focus is in a menu inside it", async () => {
  const anchor = page.getByRole("link", { name: "@ariakit" });
  const card = page.getByRole("dialog", { name: "Ariakit" });
  // Ariakit resets hover intent on scroll, so the anchor must be in view before
  // the pointer moves to it.
  anchor.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await anchor.hover();
  await expect.element(card).toBeVisible();
  // The menu renders in a portal, outside the hovercard element.
  await page.getByRole("button", { name: "Profile actions" }).click();
  await expect.element(page.getByRole("menu")).toHaveFocus();
  const cardTop = getTop(card);
  scrollBy(page.getByRole("region", { name: "Contributors" }), 0, 200);
  await expect.element(anchor).not.toBeInViewport();
  await expectToFollowAnchor(card, cardTop);
  // A close would render in the frame after that position update, and nothing
  // else shows that it didn't happen.
  await flushFrames();
  await expect.element(card).toHaveAttribute("data-open");
});

test("keep a hovercard in a shadow root open while focus is inside it", async () => {
  const button = page.getByRole("button", { name: "Copy link" });

  const anchor = page.getByRole("link", { name: "@shadow" });
  const card = page.getByRole("dialog", { name: "Shadow profile" });
  // Ariakit resets hover intent on scroll, so the anchor must be in view before
  // the pointer moves to it.
  anchor.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await anchor.hover();
  await expect.element(card).toBeVisible();
  // The button is in the shadow root of a web component inside the card, so
  // focus is in a shadow root inside another one.
  await button.click();
  await expect.poll(() => button.element().matches(":focus")).toBe(true);
  const cardTop = getTop(card);
  scrollBy(page.getByRole("region", { name: "Shadow contributors" }), 0, 200);
  await expect.element(anchor).not.toBeInViewport();
  await expectToFollowAnchor(card, cardTop);
  // A close would render in the frame after that position update, and nothing
  // else shows that it didn't happen.
  await flushFrames();
  await expect.element(card).toHaveAttribute("data-open");
});

test("keep a popover open by default when its anchor scrolls away", async () => {
  const button = page.getByRole("button", { name: "Filter" });

  const popover = page.getByText("Filter options");
  await button.click();
  await expect.element(popover).toBeVisible();
  await expect.element(button).toHaveFocus();
  const popoverTop = getTop(popover);
  scrollBy(page.getByRole("region", { name: "Filters" }), 0, 200);
  await expect.element(button).not.toBeInViewport();
  await expectToFollowAnchor(popover, popoverTop);
  // A close would render in the frame after that position update, and nothing
  // else shows that it didn't happen.
  await flushFrames();
  await expect.element(popover).toHaveAttribute("data-open");
});

test("hide a popover with hideWhenAnchorHidden when its anchor scrolls away", async () => {
  const button = page.getByRole("button", { name: "Sort" });

  await button.click();
  await expect.element(page.getByText("Sort options")).toBeVisible();
  scrollBy(page.getByRole("region", { name: "Sorting" }), 0, 200);
  await expect.element(button).not.toBeInViewport();
  await expect.element(page.getByText("Sort options")).not.toBeVisible();
});

test("keep a menu open by default when its anchor scrolls away", async () => {
  const button = page.getByRole("button", { name: "More actions" });

  const menu = page.getByRole("menu");
  await button.click();
  await expect.element(menu).toBeVisible();
  await expect.element(button).toHaveFocus();
  const menuTop = getTop(menu);
  scrollBy(page.getByRole("region", { name: "Actions" }), 0, 200);
  await expect.element(button).not.toBeInViewport();
  await expectToFollowAnchor(menu, menuTop);
  // A close would render in the frame after that position update, and nothing
  // else shows that it didn't happen.
  await flushFrames();
  await expect.element(menu).toHaveAttribute("data-open");
});

test("hide a tooltip in a native modal dialog only when its anchor scrolls out", async () => {
  await page.getByRole("button", { name: "Open native dialog" }).click();
  const panel = page.getByRole("region", { name: "Pinned" });
  const anchor = page.getByRole("button", { name: "Pin" });
  const tooltip = page.getByRole("tooltip", { name: "Pin to the top" });
  await expect.element(panel).toHaveFocus();
  await userEvent.tab();
  await expect.element(anchor).toHaveFocus();
  await expect.element(tooltip).toBeVisible();
  // The dialog is in the top layer, where an anchor that is still in view must
  // not read as hidden.
  const tooltipTop = getTop(tooltip);
  scrollBy(panel, 0, 10);
  await expectToFollowAnchor(tooltip, tooltipTop);
  // A close would render in the frame after that position update, and nothing
  // else shows that it didn't happen.
  await flushFrames();
  await expect.element(tooltip).toHaveAttribute("data-open");
  scrollBy(panel, 0, 200);
  await expect.element(anchor).not.toBeInViewport();
  await expect.element(tooltip).not.toBeInTheDocument();
});

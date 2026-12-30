import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

async function hoverOutside() {
  await userEvent.pointer({ coords: { x: 10, y: 10 } });
  await userEvent.pointer({ coords: { x: 20, y: 20 } });
  // Nothing shows a pending hide. Wait past the 20ms timeout and let React
  // render the result before checking that the tooltip stays open.
  await new Promise((resolve) => setTimeout(resolve, 60));
}

test("shows on hover, hides outside, and immediately reopens", async () => {
  const tooltipContent = page.getByRole("tooltip", { name: "Tooltip content" });

  const anchor = page.getByRole("link", { name: "Tooltip anchor" });

  await expect.element(tooltipContent).not.toBeInTheDocument();
  await anchor.hover();
  await expect.element(tooltipContent).toBeVisible();
  await hoverOutside();
  await expect.element(page.getByRole("tooltip")).not.toBeInTheDocument();

  await anchor.hover();
  await expect.element(tooltipContent).toBeVisible();
});

test("stays open when hover is followed by keyboard focus", async () => {
  const tooltip = page.getByRole("tooltip", { name: "Tooltip content" });

  const anchor = page.getByRole("link", { name: "Tooltip anchor" });
  await anchor.hover();
  await expect.element(tooltip).toBeVisible();
  await userEvent.tab();
  await expect.element(anchor).toHaveFocus();
  await hoverOutside();
  await expect.element(tooltip).toBeVisible();
});

test("shows on focus and hides after focus moves", async () => {
  const tooltip = page.getByRole("tooltip", { name: "Tooltip content" });

  page.getByRole("link", { name: "Tooltip anchor" }).element().focus();
  await expect.element(tooltip).toBeVisible();
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "After tooltip" }))
    .toHaveFocus();
  await expect.element(tooltip).not.toBeInTheDocument();
});

test("stays open after focus-visible and pointer movement", async () => {
  const tooltip = page.getByRole("tooltip", { name: "Tooltip content" });

  const anchor = page.getByRole("link", { name: "Tooltip anchor" });
  await userEvent.tab();
  await expect.element(anchor).toHaveFocus();
  await expect.element(tooltip).toBeVisible();
  await hoverOutside();
  await expect.element(tooltip).toBeVisible();
  await anchor.hover();
  await hoverOutside();
  await expect.element(tooltip).toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/7043
test("waits again after keyboard focus is lost", async () => {
  const tooltip = page.getByRole("tooltip", { name: "Tooltip content" });

  const anchor = page.getByRole("link", { name: "Tooltip anchor" });
  await anchor.hover();
  await expect.element(tooltip).toBeVisible();
  await userEvent.tab();
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "After tooltip" }))
    .toHaveFocus();
  await expect.element(tooltip).not.toBeInTheDocument();

  await hoverOutside();
  // Dispatch directly so the assertion runs before the timeout can expire when
  // the full suite delays the interaction helper.
  anchor
    .element()
    .dispatchEvent(
      new MouseEvent("mouseover", { bubbles: true, cancelable: true }),
    );
  anchor
    .element()
    .dispatchEvent(
      new MouseEvent("mouseenter", { bubbles: true, cancelable: true }),
    );
  anchor
    .element()
    .dispatchEvent(
      new MouseEvent("mousemove", { bubbles: true, cancelable: true }),
    );
  await expect.element(tooltip).not.toBeInTheDocument();
  await expect.element(tooltip).toBeVisible();
});

test("Escape from tooltip content restores its anchor", async () => {
  const tooltip = page.getByRole("tooltip", { name: "Tooltip content" });

  const anchor = page.getByRole("link", { name: "Tooltip anchor" });
  await anchor.hover();
  await expect.element(tooltip).toBeVisible();
  await tooltip.click();

  await userEvent.keyboard("{Escape}");
  await expect.element(tooltip).not.toBeInTheDocument();
  await expect.element(anchor).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7622
test("Escape keeps the tooltip closed when the anchor has pointer focus", async () => {
  const tooltip = page.getByRole("tooltip", { name: "Tooltip content" });

  const anchor = page.getByRole("link", { name: "Tooltip anchor" });
  await anchor.hover();
  await expect.element(tooltip).toBeVisible();
  await anchor.click();
  await expect.element(anchor).toHaveFocus();
  await expect.element(anchor).not.toHaveAttribute("data-focus-visible");
  await expect.element(tooltip).toBeVisible();

  // The key press makes the anchor focus-visible, which shows the tooltip in
  // other cases.
  await userEvent.keyboard("{Escape}");
  await expect.element(anchor).toHaveAttribute("data-focus-visible");
  await expect.element(tooltip).not.toBeInTheDocument();
});

test("shows when the mouse moves over the anchor without entering it", async () => {
  // A page that hydrates under a resting mouse misses the enter, so a move over
  // the anchor is the first mouse event that the anchor gets.
  page
    .getByRole("link", { name: "Tooltip anchor" })
    .element()
    .dispatchEvent(
      new MouseEvent("mousemove", {
        bubbles: true,
        cancelable: true,
        movementX: 1,
      }),
    );
  await expect
    .element(page.getByRole("tooltip", { name: "Tooltip content" }))
    .toBeVisible();
});

test("Escape from tooltip content keeps the tooltip closed", async () => {
  const anchor = page.getByRole("link", { name: "Tooltip anchor" });
  // Ariakit resets hover intent on scroll, so the anchor must be in view before
  // the pointer moves over it.
  anchor.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await anchor.hover();
  const tooltip = page.getByRole("tooltip", { name: "Tooltip content" });
  await expect.element(tooltip).toBeVisible();
  await tooltip.click();

  await userEvent.keyboard("{Escape}");
  await expect.element(tooltip).not.toBeInTheDocument();
  await expect.element(anchor).toHaveFocus();
  await expect.element(anchor).toHaveAttribute("data-focus-visible");
  // Focusable applies focus-visible to the anchor on the frame after focus
  // returns to it, which is where the tooltip could open again.
  await flushFrames(2);
  await expect.element(tooltip).not.toBeInTheDocument();
});

test("stays open when keyboard focus reopens it while a hide is pending", async () => {
  const afterTooltipButton = page.getByRole("button", {
    name: "After tooltip",
  });

  const anchor = page.getByRole("button", { name: "Delayed hide anchor" });
  // Focus starts on the element before the anchor, so one Tab moves focus to
  // the anchor.
  afterTooltipButton.element().focus();
  // Ariakit resets hover intent on scroll, so the anchor must be in view before
  // the pointer moves over it.
  anchor.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await anchor.hover();
  const tooltip = page.getByRole("tooltip", {
    name: "Delayed hide content",
    includeHidden: true,
  });
  await expect.element(tooltip).toHaveAttribute("data-open");
  // Leaving the anchor away from the tooltip hides it after the 1s hide
  // timeout. Its exit transition keeps it mounted.
  const box = anchor.element().getBoundingClientRect();
  const x = box.x + box.width / 2;
  const y = box.y + box.height + 100;
  await userEvent.pointer({ coords: { x, y } });
  await expect.element(tooltip).not.toHaveAttribute("data-open");
  await expect.element(tooltip).toHaveAttribute("data-leave");
  // The pointer moves again outside, which schedules another hide.
  await userEvent.pointer({ coords: { x, y: y + 20 } });
  await userEvent.tab();
  await expect.element(anchor).toHaveFocus();
  await expect.element(tooltip).toHaveAttribute("data-open");
  // Nothing shows the pending hide, so cross its 1s hide timeout.
  await new Promise((resolve) => setTimeout(resolve, 1000));
  await expect.element(tooltip).toHaveAttribute("data-open");
  // The pointer stays outside, and moving focus away still hides it.
  await userEvent.tab({ shift: true });
  await expect.element(afterTooltipButton).toHaveFocus();
  await expect.element(tooltip).not.toHaveAttribute("data-open");
});

// https://github.com/ariakit/ariakit/issues/8086
test("hide the tooltip after hovering the anchor's label", async () => {
  const anchor = page.getByRole("textbox", { name: "Username" });
  // Ariakit resets hover intent on scroll, so the anchor must be in view before
  // the pointer moves over it.
  anchor.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await anchor.hover();
  const tooltip = page.getByRole("tooltip", { name: "Your public name" });
  await expect.element(tooltip).toBeVisible();
  // The input matches :hover while its label is hovered, but the pointer left
  // the input, so the tooltip hides.
  await page.getByText("Username").hover();
  await expect.element(tooltip).not.toBeInTheDocument();
});

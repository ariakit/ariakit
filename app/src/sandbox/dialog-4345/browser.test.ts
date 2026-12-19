import { expect, test } from "vitest";
import { page, userEvent, commands } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

// Reproduces https://github.com/ariakit/ariakit/issues/4345

test("locks the page scroll and preserves the html inline overflow-y", async () => {
  const dialog = page.getByRole("dialog", { name: "Dialog" });

  const getHtmlStyle = () =>
    document.documentElement.getAttribute("style") || "";
  const getScrollY = () => window.scrollY;
  const getHtmlOverflowY = () =>
    getComputedStyle(document.documentElement).overflowY;
  await expect.poll(getHtmlStyle).toContain("overflow-y: scroll");
  // Scroll down first so the assertions below also cover the lock keeping the
  // current scroll position. The button is sticky, so clicking it won't scroll
  // the page back into view.
  await userEvent.pointer({ coords: { x: 10, y: 10 } });
  await commands.wheel(0, 200);
  // Wheel scrolling can be animated (Chromium on Linux), so wait for the scroll
  // position to settle before capturing it.
  let scrollYBeforeOpen = 0;
  await expect
    .poll(() => {
      const previous = scrollYBeforeOpen;
      scrollYBeforeOpen = getScrollY();
      return previous > 0 && previous === scrollYBeforeOpen;
    })
    .toBe(true);
  await page.getByRole("button", { name: "Show modal" }).click();
  await expect.element(dialog).toBeVisible();
  await expect.poll(getHtmlOverflowY).toBe("hidden");
  // WebKit's scrolling thread gets the hidden overflow from the frame that
  // paints it, and a wheel before the next frame still scrolls the page. No
  // page state shows when the scrolling thread has it.
  await flushFrames();
  // The page scrolls through the html element (overflow-y: scroll), so its body
  // overflow doesn't propagate to the viewport. This wheel must be blocked by
  // the html-level lock; a body-only lock wouldn't prevent it.
  await commands.wheel(0, 300);
  await new Promise((resolve) => setTimeout(resolve, 250));
  expect(getScrollY()).toBe(scrollYBeforeOpen);
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  // The lock must restore the html inline style exactly as it was.
  await expect.poll(getHtmlStyle).toContain("overflow-y: scroll");
  expect(getHtmlStyle()).not.toContain("hidden");
  expect(getHtmlStyle()).not.toContain("scrollbar-gutter");
  // WebKit's scrolling thread also needs a paint to see the restored overflow.
  await flushFrames();
  // Focusing the sticky disclosure button on hide scrolls the page to the
  // button's flow position at the top, which is browser focus behavior outside
  // the lock's contract, so assert that the page scrolls again relative to
  // wherever the close landed.
  const scrollYAfterClose = getScrollY();
  await commands.wheel(0, 300);
  await expect.poll(getScrollY).toBeGreaterThan(scrollYAfterClose);
});

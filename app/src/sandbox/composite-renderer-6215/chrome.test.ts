import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

// https://github.com/ariakit/ariakit/issues/6215
//
// Scrolling the virtualized list mounts and unmounts item nodes, and each item
// is measured by the renderer's internal ResizeObserver. Items that scroll out
// (or remount to a new node, or are removed when the list unmounts) must stop
// being observed so their detached nodes aren't retained. The sandbox wraps the
// real ResizeObserver and shows how many observed item nodes are detached from
// the document; that count must stay at 0.
test("does not retain detached item nodes that are no longer rendered", async () => {
  // The scroll container has no semantic role; it's only used for scrollTop/
  // scrollHeight mechanics, not assertions.
  const scroller = page.getByCss(".scroller").element();
  const scrollTo = async (top: number) => {
    scroller.scrollTop = top;
    // The renderer measures rows after scrolling. Start the next scroll only
    // after ResizeObserver has delivered the previous frame's measurements.
    await flushFrames();
  };
  const detachedCount = page.getByRole("status");

  // The list renders and measures items to begin with. Anchor the pattern so it
  // doesn't also match the "Refresh items" control.
  const firstItem = page.getByRole("button", { name: /^item / }).first();
  await expect.element(firstItem).toBeVisible();
  const itemHeight = firstItem.element().getBoundingClientRect().height;

  // Scroll through the whole list so many item nodes mount and unmount. The
  // renderer replaces its height estimate as it measures each new row.
  for (
    let top = 0;
    top < scroller.scrollHeight - scroller.clientHeight;
    top += 320
  ) {
    await scrollTo(top);
    const visibleItemIndex = Math.floor(scroller.scrollTop / itemHeight);
    await expect
      .element(page.getByRole("button", { name: `item ${visibleItemIndex}` }))
      .toBeVisible();
  }
  await scrollTo(scroller.scrollHeight);
  await expect
    .element(page.getByRole("button", { name: "item 198" }))
    .toBeVisible();
  await scrollTo(0);
  await expect
    .element(page.getByRole("button", { name: "item 1" }))
    .toBeVisible();
  // The leak counter samples detached nodes on its own frame loop. Its expected
  // zero is not a positive completion state, so cross that loop after the
  // rendered item confirms the final scroll has completed.
  await flushFrames();

  // Scrolled-out items must have been unobserved — no detached node retained.
  await expect.element(detachedCount).toHaveTextContent("0");

  // Re-rendering items to new nodes (same id) must unobserve the old nodes.
  await page.getByRole("button", { name: "Refresh items" }).click();
  // Refreshing preserves every visible label, and the expected leak count is
  // still zero, so neither exposes a positive completion state to await.
  await flushFrames();
  await expect.element(detachedCount).toHaveTextContent("0");

  // Unmounting the list must disconnect the observer — still nothing retained.
  await page.getByRole("button", { name: "Unmount the list" }).click();
  await expect
    .element(page.getByRole("button", { name: /^item / }))
    .toHaveLength(0);
  // The list removal is observable above, but the negative leak counter is
  // sampled on the following frames and could otherwise pass while stale.
  await flushFrames();
  await expect.element(detachedCount).toHaveTextContent("0");
});

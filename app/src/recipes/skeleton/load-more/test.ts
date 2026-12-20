import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

// Resolves when a page of the feed starts to grow. The listener must be added
// before the click, because the growth can end before the next check.
function waitForPageGrowth(feed: Locator) {
  return new Promise<void>((resolve) => {
    (feed.element() as HTMLElement).addEventListener(
      "transitionrun",
      (event) => {
        if (event.propertyName !== "max-height") return;
        resolve();
      },
    );
  });
}

// Resolves when the pages of the feed stop growing.
async function waitForPagesGrown(feed: Locator) {
  const element = feed.element();
  const animations = element.getAnimations({ subtree: true });
  const growth = animations.filter(
    (animation) =>
      animation instanceof CSSTransition &&
      animation.transitionProperty === "max-height",
  );
  await Promise.all(growth.map((animation) => animation.finished));
}

// https://github.com/ariakit/ariakit/pull/7993#discussion_r4317548115
test("keeps the layout when each page loads", async () => {
  const feed = page.getByRole("region", { name: "Feed" });
  const loadMore = page.getByRole("button", { name: "Load more" });
  const getFeedBottom = () => getBox(feed).bottom;
  for (const author of ["Ana Souza", "Maya Chen"]) {
    await expect.element(loadMore).toBeEnabled();
    await loadMore.click();
    await expect
      .element(page.getByRole("status"))
      .toHaveTextContent("Loading posts");
    // The placeholders take their full height when the page stops growing,
    // before the posts load.
    await waitForPagesGrown(feed);
    const placeholdersBottom = getFeedBottom();
    await expect.element(page.getByText(author)).toBeVisible();
    expect(getFeedBottom()).toBe(placeholdersBottom);
  }
});

// A preview card in the same row follows the height of the feed, so a page that
// takes its height at once makes that card jump.
test("grows each new page into place", async () => {
  const feed = page.getByRole("region", { name: "Feed" });
  const loadMore = page.getByRole("button", { name: "Load more" });
  await expect.element(loadMore).toBeEnabled();
  const growth = waitForPageGrowth(feed);
  await loadMore.click();
  await growth;
});

// Each page takes 1.2 seconds to load.
const timeout = 3000;

test("keeps loaded posts visible while more posts load", async () => {
  await expect
    .element(page.getByText("Priya Raman"), { timeout })
    .toBeInTheDocument();
  await page.getByRole("button", { name: "Load more" }).click();
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Loading posts");
  await expect.element(page.getByText("Priya Raman")).toBeInTheDocument();
  await expect.element(page.getByText("Leo Martins")).toBeInTheDocument();
  await expect
    .element(page.getByText("Kenji Ito"), { timeout })
    .toBeInTheDocument();
  await expect.element(page.getByText("Priya Raman")).toBeInTheDocument();
});

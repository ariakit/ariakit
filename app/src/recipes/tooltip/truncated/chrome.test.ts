import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";
import {
  SHOW_TIMEOUT,
  hoverPastShowTimeout,
  watchOpening,
} from "#app/test-utils/browser/tooltip.ts";

const LONG_NAME = "Design review notes for the new onboarding flow";

test("keeps focus on a link when a resize changes if it cuts its text off", async () => {
  const section = page.getByRole("region", { name: "Recent documents" });
  const link = page.getByRole("link", { name: LONG_NAME });
  await userEvent.tab();
  await userEvent.tab();
  await expect.element(link).toHaveFocus();
  await expect
    .element(page.getByRole("tooltip", { name: LONG_NAME }))
    .toBeVisible();
  // The example has a fixed width, so the test widens it, as a layout that fits
  // its container would.
  section.element().style.width = "60rem";
  // The link measures itself in a ResizeObserver callback. The tooltip closes
  // when that update commits, which is when focus could go.
  await expect.element(page.getByRole("tooltip")).toHaveLength(0);
  await expect.element(link).toHaveFocus();
  section.element().style.width = "";
  await expect
    .poll(() => link.element().scrollWidth > link.element().clientWidth)
    .toBe(true);
  // The tooltip must stay closed until the next focus or hover, and no state
  // shows that the callback has run, so the test crosses the frames that
  // deliver it and the React commit that follows.
  await flushFrames();
  await expect.element(page.getByRole("tooltip")).toHaveLength(0);
  await hoverOver(link);
  await expect
    .element(page.getByRole("tooltip", { name: LONG_NAME }))
    .toBeVisible();
  await expect.element(link).toHaveFocus();
});

test("shows the full text of a link that cuts it off", async () => {
  const link = page.getByRole("link", { name: LONG_NAME });
  await hoverOver(link);
  await expect
    .element(page.getByRole("tooltip", { name: LONG_NAME }))
    .toBeVisible();
});

test("has no tooltip for a link that shows all of its text", async () => {
  await userEvent.tab();
  await expect
    .element(page.getByRole("link", { name: "Roadmap" }))
    .toHaveFocus();
  await hoverPastShowTimeout(page.getByRole("link", { name: "Roadmap" }));
  await expect.element(page.getByRole("tooltip")).toHaveLength(0);
});

// Focus and hover on a link without a tooltip must not open a tooltip that the
// next tooltip skips its delay for.
test("keeps the show delay after a link without a tooltip", async () => {
  const link = page.getByRole("link", { name: LONG_NAME });
  // Ariakit resets hover intent on scroll, so the anchor must be in view before
  // the pointer moves over it.
  link.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  const opening = watchOpening(link, LONG_NAME);
  // The hover must come within the 300ms that a closed tooltip stays active, so
  // the focus check waits until after it.
  page.getByRole("link", { name: "Roadmap" }).element().focus();
  await link.hover();
  await expect
    .element(page.getByRole("link", { name: "Roadmap" }))
    .toHaveFocus();
  const { delay } = await opening();
  expect(delay).toBeGreaterThanOrEqual(SHOW_TIMEOUT);
});

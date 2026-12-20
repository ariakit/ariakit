import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { hoverTimeout, wheelInFrame } from "./browser.test-helper.ts";

// The page can't see into a cross-origin frame, so only the mouseout on the way
// into the frame tells that the mouse left the page. Playwright Chrome doesn't
// always send it, so this test runs only in Firefox and Safari.

// https://github.com/ariakit/ariakit/issues/8383
test("ignore page scrolls while the mouse rests in a cross-origin frame next to the anchors", async () => {
  const nav = page.getByRole("navigation", { name: "Sites" });
  page
    .getByRole("navigation", { name: "Sites" })
    .element()
    .scrollIntoView({ block: "nearest", inline: "nearest" });
  await wheelInFrame({
    above: nav.getByRole("link", { name: "Home" }),
    below: nav.getByRole("link", { name: "Docs" }),
    frame: page.getByCss("iframe[title='External page']"),
  });
  // The scroll event fires after the wheel resolves, in the next frame.
  await flushFrames();
  // A scroll that counted as hover would show the hovercard after the show
  // timeout, which nothing shows while it's pending.
  await new Promise((resolve) => setTimeout(resolve, hoverTimeout));
  await expect.element(page.getByRole("dialog")).toHaveLength(0);
});

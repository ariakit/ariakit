import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { hoverTimeout, wheelInFrame, wheelTo } from "./browser.test-helper.ts";

// Half of the default show timeout. A hovercard that closed and opened again
// would take the whole show timeout.
const midwayToShowTimeout = hoverTimeout / 2;

// Without hoverOnScroll, Playwright WebKit closes this hovercard when the old
// anchor scrolls out and opens it again on the next anchor after the show
// timeout, so this test runs in every engine.
test("move the hovercard without closing it when the old anchor scrolls out", async () => {
  const nav = page.getByRole("navigation", { name: "Components" });
  // Ariakit resets hover intent on scroll, so the list must be in view before
  // the pointer moves to it.
  page
    .getByRole("navigation", { name: "Components" })
    .element()
    .scrollIntoView({ block: "nearest", inline: "nearest" });
  await nav.getByRole("link", { name: "Select" }).hover();
  await expect
    .element(page.getByRole("dialog", { name: "Select" }))
    .toBeVisible();
  await wheelTo(
    nav.getByRole("link", { name: "Select" }),
    nav.getByRole("link", { name: "Tab" }),
  );
  await expect
    .element(nav.getByRole("link", { name: "Select" }))
    .not.toBeInViewport();
  // The position update of the old anchor runs on the scroll event, and a close
  // would render in the next frame.
  await flushFrames();
  // A hovercard that closed would be hidden until it opened again after the
  // show timeout, so it must be open on the new anchor within half of it.
  await expect
    .element(page.getByRole("dialog", { name: "Tab" }), {
      timeout: midwayToShowTimeout,
    })
    .toHaveAttribute("data-open");
});

// https://github.com/ariakit/ariakit/issues/8383
test("ignore page scrolls while the mouse rests in a frame next to the anchors", async () => {
  const nav = page.getByRole("navigation", { name: "Pages" });
  page
    .getByRole("navigation", { name: "Pages" })
    .element()
    .scrollIntoView({ block: "nearest", inline: "nearest" });
  await wheelInFrame({
    above: nav.getByRole("link", { name: "Home" }),
    below: nav.getByRole("link", { name: "Docs" }),
    frame: page.getByCss("iframe[title='Embedded page']"),
  });
  // The scroll event fires after the wheel resolves, in the next frame.
  await flushFrames();
  // A scroll that counted as hover would show the hovercard after the show
  // timeout, which nothing shows while it's pending.
  await new Promise((resolve) => setTimeout(resolve, hoverTimeout));
  await expect.element(page.getByRole("dialog")).toHaveLength(0);
});

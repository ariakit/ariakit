import { expect, test } from "vitest";
import { page, userEvent, commands } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { countAnimations } from "#app/test-utils/browser/ariakit-ui.ts";
import {
  getCenterY,
  hoverTimeout,
  wheelInFrame,
  wheelTo,
} from "./browser.test-helper.ts";

// After a scroll, Playwright WebKit sends a mousemove whose screen position
// differs from its real moves, so the mouse hover moves, opens, and hides the
// popups there whether a scroll counts as hover or not. Chrome and Firefox send
// no mousemove after a scroll, so these tests run only there.

test("move an open hovercard to the anchor that a scroll moves under the mouse", async () => {
  const nav = page.getByRole("navigation", { name: "Components" });
  // Ariakit resets hover intent on scroll, so the list must be in view before
  // the pointer moves to it.
  page
    .getByRole("navigation", { name: "Components" })
    .element()
    .scrollIntoView({ block: "nearest", inline: "nearest" });
  await nav.getByRole("link", { name: "Checkbox" }).hover();
  await expect
    .element(page.getByRole("dialog", { name: "Checkbox" }))
    .toBeVisible();
  await wheelTo(
    nav.getByRole("link", { name: "Checkbox" }),
    nav.getByRole("link", { name: "Select" }),
  );
  await expect
    .element(page.getByRole("dialog", { name: "Select" }))
    .toBeVisible();
});

test("open a closed hovercard when a scroll moves an anchor under the mouse", async () => {
  const nav = page.getByRole("navigation", { name: "Components" });
  page
    .getByRole("navigation", { name: "Components" })
    .element()
    .scrollIntoView({ block: "nearest", inline: "nearest" });
  await nav.getByRole("heading", { name: "Overlays" }).hover();
  await expect.element(page.getByRole("dialog")).toHaveLength(0);
  await wheelTo(
    nav.getByRole("heading", { name: "Overlays" }),
    nav.getByRole("link", { name: "Dialog" }),
  );
  await expect
    .element(page.getByRole("dialog", { name: "Dialog" }))
    .toBeVisible();
});

test("hide the hovercard when a scroll leaves no anchor under the mouse", async () => {
  const dialog = page.getByRole("dialog", { name: "Slider" });

  const nav = page.getByRole("navigation", { name: "Components" });
  page
    .getByRole("navigation", { name: "Components" })
    .element()
    .scrollIntoView({ block: "nearest", inline: "nearest" });
  await nav.getByRole("link", { name: "Slider" }).hover();
  await expect.element(dialog).toBeVisible();
  await wheelTo(
    nav.getByRole("link", { name: "Slider" }),
    nav.getByRole("heading", { name: "Overlays" }),
  );
  await expect.element(dialog).not.toBeInTheDocument();
});

test("move the hovercard when a scroll moves a nested anchor under the mouse", async () => {
  const inbox = page.getByRole("region", { name: "Inbox" });
  page
    .getByRole("region", { name: "Inbox" })
    .element()
    .scrollIntoView({ block: "nearest", inline: "nearest" });
  // The button is a tooltip anchor inside the message, which is a hovercard
  // anchor, so the mouse hovers both.
  await inbox.getByRole("button", { name: "Archive Meeting" }).hover();
  await expect
    .element(page.getByRole("dialog", { name: "Meeting" }))
    .toBeVisible();
  await wheelTo(
    inbox.getByRole("button", { name: "Archive Meeting" }),
    inbox.getByRole("button", { name: "Archive Release" }),
  );
  await expect
    .element(page.getByRole("dialog", { name: "Release" }))
    .toBeVisible();
});

// The hovercard's own hoverOnScroll accepts the list scroll, while the
// tooltip's on the same element rejects it.
test("hide the hovercard by its own callback when its anchor is also a tooltip anchor", async () => {
  const dialog = page.getByRole("dialog", { name: "Dan" });

  const authors = page.getByRole("region", { name: "Authors" });
  page
    .getByRole("region", { name: "Authors" })
    .element()
    .scrollIntoView({ block: "nearest", inline: "nearest" });
  await authors.getByRole("link", { name: "Dan" }).hover();
  await expect.element(dialog).toBeVisible();
  await wheelTo(
    authors.getByRole("link", { name: "Dan" }),
    authors.getByRole("heading", { name: "Engineering" }),
  );
  await expect.element(dialog).not.toBeInTheDocument();
});

test("hover both anchors of one element when a scroll moves it under the mouse", async () => {
  const authors = page.getByRole("region", { name: "Authors" });
  page
    .getByRole("region", { name: "Authors" })
    .element()
    .scrollIntoView({ block: "nearest", inline: "nearest" });
  await authors.getByRole("link", { name: "Ana" }).hover();
  await expect.element(page.getByRole("dialog", { name: "Ana" })).toBeVisible();
  await expect
    .element(page.getByRole("tooltip", { name: "Design lead" }))
    .toBeVisible();
  // Both callbacks accept a page scroll.
  const distance =
    getCenterY(authors.getByRole("link", { name: "Ben" })) -
    getCenterY(authors.getByRole("link", { name: "Ana" }));
  window.scrollBy(0, distance);
  await expect.element(page.getByRole("dialog", { name: "Ben" })).toBeVisible();
  await expect
    .element(page.getByRole("tooltip", { name: "Illustrator" }))
    .toBeVisible();
});

test("show the next tooltip at once while another tooltip is open", async () => {
  const openFile2Tooltip = page.getByRole("tooltip", { name: "Open File 2" });

  const files = page.getByRole("region", { name: "Recent files" });
  page
    .getByRole("region", { name: "Recent files" })
    .element()
    .scrollIntoView({ block: "nearest", inline: "nearest" });
  await files.getByRole("button", { name: "File 2" }).hover();
  await expect.element(openFile2Tooltip).toBeVisible();
  await wheelTo(
    files.getByRole("button", { name: "File 2" }),
    files.getByRole("button", { name: "File 3" }),
  );
  const tooltip = page.getByRole("tooltip", { name: "Open File 3" });
  await expect.element(tooltip).toBeVisible();
  // Only a tooltip that shows at once because of the skip window has this
  // attribute.
  await expect.element(tooltip).toHaveAttribute("data-instant");
  await expect.element(openFile2Tooltip).not.toBeInTheDocument();
});

test("keep the hovercard on its anchor without hoverOnScroll", async () => {
  const dialog = page.getByRole("dialog", { name: "Button" });

  const nav = page.getByRole("navigation", { name: "Without hoverOnScroll" });
  page
    .getByRole("navigation", { name: "Without hoverOnScroll" })
    .element()
    .scrollIntoView({ block: "nearest", inline: "nearest" });
  await nav.getByRole("link", { name: "Button" }).hover();
  await expect.element(dialog).toBeVisible();
  await wheelTo(
    nav.getByRole("link", { name: "Button" }),
    nav.getByRole("link", { name: "Checkbox" }),
  );
  await expect
    .element(nav.getByRole("link", { name: "Button" }))
    .toBeInViewport();
  // The scroll event fires after the wheel resolves, in the next frame.
  await flushFrames();
  // A scroll that counted as hover would move the hovercard at once, and hide
  // it after the hide timeout, which nothing shows while it's pending.
  await new Promise((resolve) => setTimeout(resolve, hoverTimeout));
  await expect.element(dialog).toHaveAttribute("data-open");
});

// A scroll can't see inside shadow roots, so it doesn't count as hover for the
// anchors there.
test("keep the hovercard open when the page scrolls under an anchor in a shadow root", async () => {
  const dialog = page.getByRole("dialog", { name: "Button" });

  const nav = page.getByRole("navigation", { name: "Shadow root" });
  page
    .getByRole("navigation", { name: "Shadow root" })
    .element()
    .scrollIntoView({ block: "nearest", inline: "nearest" });
  await nav.getByRole("link", { name: "Button" }).hover();
  await expect.element(dialog).toBeVisible();
  // A small page scroll keeps the anchor under the mouse.
  window.scrollBy(0, 4);
  // The script scroll fires its scroll event in the next frame.
  await flushFrames();
  // A scroll that counted as hover would hide the hovercard after the hide
  // timeout, which nothing shows while it's pending.
  await new Promise((resolve) => setTimeout(resolve, hoverTimeout));
  await expect.element(dialog).toHaveAttribute("data-open");
});

test("keep a hovercard in a shadow root open when the page scrolls under it", async () => {
  const nav = page.getByRole("navigation", { name: "Overlay" });
  const card = page.getByRole("dialog", { name: "Button" });
  page
    .getByRole("navigation", { name: "Overlay" })
    .element()
    .scrollIntoView({ block: "nearest", inline: "nearest" });
  await nav.getByRole("link", { name: "Button" }).hover();
  await expect.element(card).toBeVisible();
  await card.hover();
  // A small page scroll moves the hovercard with its anchor, so the mouse stays
  // on the hovercard.
  window.scrollBy(0, 4);
  // The script scroll fires its scroll event in the next frame.
  await flushFrames();
  // A scroll that counted as hover would hide the hovercard after the hide
  // timeout, which nothing shows while it's pending.
  await new Promise((resolve) => setTimeout(resolve, hoverTimeout));
  await expect.element(card).toHaveAttribute("data-open");
});

test("ignore scrolls after a key press until the mouse moves", async () => {
  const buttonDialog = page.getByRole("dialog", { name: "Button" });

  const nav = page.getByRole("navigation", { name: "Components" });
  page
    .getByRole("navigation", { name: "Components" })
    .element()
    .scrollIntoView({ block: "nearest", inline: "nearest" });
  await nav.getByRole("link", { name: "Button" }).hover();
  await expect.element(buttonDialog).toBeVisible();
  await userEvent.keyboard("a");
  await wheelTo(
    nav.getByRole("link", { name: "Button" }),
    nav.getByRole("link", { name: "Checkbox" }),
  );
  await expect
    .element(nav.getByRole("link", { name: "Button" }))
    .toBeInViewport();
  // The scroll event fires after the wheel resolves, in the next frame.
  await flushFrames();
  // A scroll that counted as hover would hide the hovercard after the hide
  // timeout, which nothing shows while it's pending.
  await new Promise((resolve) => setTimeout(resolve, hoverTimeout));
  await expect.element(buttonDialog).toHaveAttribute("data-open");
  // A mouse move counts as hover again.
  await nav
    .getByRole("link", { name: "Checkbox" })
    .hover({ position: { x: 4, y: 4 } });
  await expect
    .element(page.getByRole("dialog", { name: "Checkbox" }))
    .toBeVisible();
});

// Shift with the mouse wheel scrolls sideways, and modifier keys don't scroll
// on their own.
test("keep counting scrolls after a modifier key press", async () => {
  const nav = page.getByRole("navigation", { name: "Components" });
  page
    .getByRole("navigation", { name: "Components" })
    .element()
    .scrollIntoView({ block: "nearest", inline: "nearest" });
  await nav.getByRole("link", { name: "Button" }).hover();
  await expect
    .element(page.getByRole("dialog", { name: "Button" }))
    .toBeVisible();
  await userEvent.keyboard("{Shift}");
  await wheelTo(
    nav.getByRole("link", { name: "Button" }),
    nav.getByRole("link", { name: "Checkbox" }),
  );
  await expect
    .element(page.getByRole("dialog", { name: "Checkbox" }))
    .toBeVisible();
});

test("count only the scrolls that the hoverOnScroll callback accepts", async () => {
  const buttonDialog = page.getByRole("dialog", { name: "Button" });

  const nav = page.getByRole("navigation", { name: "List scrolls" });
  page
    .getByRole("navigation", { name: "List scrolls" })
    .element()
    .scrollIntoView({ block: "nearest", inline: "nearest" });
  await nav.getByRole("link", { name: "Button" }).hover();
  await expect.element(buttonDialog).toBeVisible();
  // The callback rejects a page scroll, for both the move and the hide.
  const distance =
    getCenterY(nav.getByRole("link", { name: "Checkbox" })) -
    getCenterY(nav.getByRole("link", { name: "Button" }));
  window.scrollBy(0, distance);
  // The script scroll fires its scroll event in the next frame.
  await flushFrames();
  // A rejected hide would run only after the hide timeout, which nothing shows
  // while it's pending.
  await new Promise((resolve) => setTimeout(resolve, hoverTimeout));
  await expect.element(buttonDialog).toHaveAttribute("data-open");
  // It accepts a scroll of the list.
  await wheelTo(
    nav.getByRole("link", { name: "Checkbox" }),
    nav.getByRole("link", { name: "Select" }),
  );
  await expect
    .element(page.getByRole("dialog", { name: "Select" }))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/8383
test("keep the hovercard open when the page scrolls while the mouse rests in its frame", async () => {
  const link = page.getByRole("link", { name: "Embed" });

  const card = page.getByRole("dialog", { name: "Embed" });
  const preview = page.getByCss("iframe[title='Embed preview']");
  link.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await link.hover();
  await expect.element(card).toBeVisible();
  // The hovercard scales in when it opens, so the mouse moves on it after it
  // settles.
  await expect.poll(() => countAnimations(card)).toBe(0);
  const cardBox = card.element().getBoundingClientRect();
  const previewBox = preview.element().getBoundingClientRect();
  // The mouse enters the frame through its bottom border, which belongs to the
  // page, and then moves up into the frame.
  const borderY = previewBox.y + previewBox.height - 0.5;
  await userEvent.pointer({
    coords: { x: previewBox.x + 40, y: cardBox.y + cardBox.height - 2 },
  });
  await userEvent.pointer({ coords: { x: previewBox.x + 40, y: borderY } });
  await userEvent.pointer({
    coords: { x: previewBox.x + 40, y: previewBox.y + 40 },
  });
  // The page scroll moves the hovercard with its anchor, so the mouse stays in
  // the frame, while the point on the border moves out of the hovercard.
  const distance = cardBox.y + cardBox.height - borderY + 8;
  window.scrollBy(0, distance);
  await expect
    .poll(() => card.element().getBoundingClientRect().y)
    .toBeLessThan(cardBox.y);
  // The script scroll fires its scroll event in the next frame.
  await flushFrames();
  // A scroll that counted as hover would hide the hovercard after the hide
  // timeout, which nothing shows while it's pending.
  await new Promise((resolve) => setTimeout(resolve, hoverTimeout));
  await expect.element(card).toHaveAttribute("data-open");
});

// https://github.com/ariakit/ariakit/issues/8383
test("count scrolls as hover again after the mouse moves from a frame back to the list", async () => {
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
  const docs = nav
    .getByRole("link", { name: "Docs" })
    .element()
    .getBoundingClientRect();
  const blog = nav
    .getByRole("link", { name: "Blog" })
    .element()
    .getBoundingClientRect();
  // The gap between the links, away from the frame.
  const gapY = (docs.y + docs.height + blog.y) / 2;
  await userEvent.pointer({ coords: { x: docs.x + 4, y: gapY } });
  await commands.wheel(
    0,
    getCenterY(nav.getByRole("link", { name: "Blog" })) - gapY,
  );
  await expect
    .element(page.getByRole("dialog", { name: "Blog" }))
    .toBeVisible();
});

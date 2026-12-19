import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { countAnimations } from "#app/test-utils/browser/ariakit-ui.ts";

async function hoverOutside() {
  await userEvent.pointer({ coords: { x: 10, y: 10 } });
}

// https://github.com/ariakit/ariakit/issues/7043
test("shows after hovering and hides after hovering outside", async () => {
  const hovercard = page.getByRole("dialog", { name: "Ariakit profile" });
  await expect.element(hovercard).not.toBeInTheDocument();

  // Dispatch directly so the assertions run before the timeout can expire when
  // the full suite delays the interaction helper.
  page
    .getByRole("link", { name: "@ariakit.com" })
    .element()
    .dispatchEvent(
      new MouseEvent("mousemove", { bubbles: true, cancelable: true }),
    );
  await expect.element(hovercard).not.toBeInTheDocument();
  await expect.element(hovercard).toBeVisible();

  document.body.dispatchEvent(
    new MouseEvent("mousemove", { bubbles: true, cancelable: true }),
  );
  await expect.element(hovercard).toBeVisible();
  await expect.element(hovercard).not.toBeInTheDocument();
});

test("stays open while focused", async () => {
  const hovercard = page.getByRole("dialog", { name: "Ariakit profile" });
  await page.getByRole("link", { name: "@ariakit.com" }).hover();
  await expect.element(hovercard).toBeVisible();
  await page.getByRole("button", { name: "Follow" }).click();

  await hoverOutside();
  await new Promise((resolve) => setTimeout(resolve, 300));
  await expect.element(hovercard).toBeVisible();
});

test("stays open when the pointer quickly returns", async () => {
  const hovercard = page.getByRole("dialog", { name: "Ariakit profile" });
  const anchor = page.getByRole("link", { name: "@ariakit.com" });
  await anchor.hover();
  await expect.element(hovercard).toBeVisible();

  await hoverOutside();
  await new Promise((resolve) => setTimeout(resolve, 100));
  await anchor.hover();
  await new Promise((resolve) => setTimeout(resolve, 300));
  await expect.element(hovercard).toBeVisible();

  await hoverOutside();
  await new Promise((resolve) => setTimeout(resolve, 100));
  await page.getByRole("button", { name: "Follow" }).hover();
  await new Promise((resolve) => setTimeout(resolve, 300));
  await expect.element(hovercard).toBeVisible();
});

test("Escape closes an unfocused hovercard without moving focus", async () => {
  const hovercard = page.getByRole("dialog", { name: "Ariakit profile" });
  const anchor = page.getByRole("link", { name: "@ariakit.com" });
  await anchor.hover();
  await expect.element(hovercard).toBeVisible();

  await userEvent.keyboard("{Escape}");
  await expect.element(hovercard).not.toBeInTheDocument();
  await expect.element(anchor).not.toHaveFocus();
});

test("Escape closes a focused hovercard and restores the anchor", async () => {
  const hovercard = page.getByRole("dialog", { name: "Ariakit profile" });
  const anchor = page.getByRole("link", { name: "@ariakit.com" });
  await anchor.hover();
  await expect.element(hovercard).toBeVisible();
  await page.getByRole("button", { name: "Follow" }).click();

  await userEvent.keyboard("{Escape}");
  await expect.element(hovercard).not.toBeInTheDocument();
  await expect.element(anchor).toHaveFocus();
});

test("hideOnClick shows the hovercard again after the mouse leaves the anchor without a move", async () => {
  const dialog = page.getByRole("dialog", { name: "Docs preview" });

  const anchor = page.getByRole("link", { name: "Ariakit docs" });
  await anchor.hover();
  await expect.element(dialog).toBeVisible();
  await anchor.click();
  await expect.element(dialog).not.toBeInTheDocument();
  // The mouse leaves straight to a parent frame or out of the window, so no
  // mouse move reaches this document before it comes back.
  anchor
    .element()
    .dispatchEvent(
      new MouseEvent("mouseleave", { bubbles: true, cancelable: true }),
    );
  anchor
    .element()
    .dispatchEvent(
      new MouseEvent("mousemove", { bubbles: true, cancelable: true }),
    );
  await expect.element(dialog).toBeVisible();
});

// The hovercards of the sandbox show after 20ms and hide after 200ms.
const SHOW_TIMEOUT = 20;
const HIDE_TIMEOUT = 200;

// https://github.com/ariakit/ariakit/issues/8490
test("stays open when focus moves into it while a hide is pending", async () => {
  const anchor = page.getByRole("link", { name: "@ariakit.com" });
  const hovercard = page.getByRole("dialog", { name: "Ariakit profile" });
  const follow = page.getByRole("button", { name: "Follow" });
  anchor.element().focus();
  await anchor.hover();
  await expect.element(hovercard).toBeVisible();
  // The mouse moves away from the anchor, not toward the hovercard, which
  // schedules a hide.
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await userEvent.tab();
  await expect.element(follow).toHaveFocus();
  // The pending hide would run after the hide timeout, and no state shows that
  // the timeout passed without it.
  await new Promise((resolve) => setTimeout(resolve, HIDE_TIMEOUT + 100));
  await expect.element(hovercard).toHaveAttribute("data-open");
  await expect.element(follow).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/8490
test("stays open when focus moves into a nested hovercard while a hide is pending", async () => {
  const anchor = page.getByRole("link", { name: "Ariakit team" });
  const nestedAnchor = page.getByRole("link", { name: "@diegohaz" });
  const hovercard = page.getByRole("dialog", { name: "Team members" });
  const nestedHovercard = page.getByRole("dialog", { name: "Member profile" });
  const message = page.getByRole("button", { name: "Message" });
  anchor.element().focus();
  await anchor.hover();
  await expect.element(hovercard).toBeVisible();
  // The hovercard scales in. A hover on a moving link retries, and a retry can
  // scroll the link to the top of the screen, which cancels the pending show.
  await expect.poll(() => countAnimations(hovercard)).toBe(0);
  await nestedAnchor.hover();
  await expect.element(nestedHovercard).toBeVisible();
  // The mouse moves away from both hovercards, which schedules their hides.
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  // Two Tab presses move focus through the nested anchor into the nested
  // hovercard. A focus check between them could use up the hide timeout.
  await userEvent.tab();
  await userEvent.tab();
  await expect.element(message).toHaveFocus();
  // The pending hides would run after the hide timeout, and no state shows that
  // the timeout passed without them.
  await new Promise((resolve) => setTimeout(resolve, HIDE_TIMEOUT + 100));
  await expect.element(hovercard).toHaveAttribute("data-open");
  await expect.element(nestedHovercard).toHaveAttribute("data-open");
  await expect.element(message).toHaveFocus();
});

test("Escape keeps the hovercard closed while the pointer rests on the anchor", async () => {
  const anchor = page.getByRole("link", { name: "@ariakit.com" });
  const hovercard = page.getByRole("dialog", { name: "Ariakit profile" });
  await anchor.hover();
  await expect.element(hovercard).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(hovercard).not.toBeInTheDocument();
  // The pointer moves on the anchor, which doesn't show the hovercard again.
  // The hovercard would show after the show timeout, and no state shows that
  // the timeout passed without it.
  await anchor.hover({ position: { x: 2, y: 2 } });
  await anchor.hover({ position: { x: 4, y: 4 } });
  await new Promise((resolve) => setTimeout(resolve, SHOW_TIMEOUT + 100));
  await expect.element(hovercard).not.toBeInTheDocument();
  // Once the pointer leaves the anchor, the anchor shows it again.
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await anchor.hover();
  await expect.element(hovercard).toBeVisible();
});

test("keeps the hovercard open when its anchor is clicked", async () => {
  const anchor = page.getByRole("link", { name: "@ariakit.com" });
  const hovercard = page.getByRole("dialog", { name: "Ariakit profile" });
  await anchor.hover();
  await expect.element(hovercard).toBeVisible();
  await anchor.click();
  await expect.element(hovercard).toHaveAttribute("data-open");
});

test("hideOnClick hides the hovercard until the pointer leaves the anchor", async () => {
  const anchor = page.getByRole("link", { name: "Ariakit docs" });
  const hovercard = page.getByRole("dialog", { name: "Docs preview" });
  await anchor.hover();
  await expect.element(hovercard).toBeVisible();
  await anchor.click();
  await expect.element(hovercard).not.toBeInTheDocument();
  // The pointer moves on the anchor, which doesn't show the hovercard again.
  // The hovercard would show after the show timeout, and no state shows that
  // the timeout passed without it.
  await anchor.hover({ position: { x: 2, y: 2 } });
  await anchor.hover({ position: { x: 4, y: 4 } });
  await new Promise((resolve) => setTimeout(resolve, SHOW_TIMEOUT + 100));
  await expect.element(hovercard).not.toBeInTheDocument();
  // Once the pointer leaves the anchor, the anchor shows it again.
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await anchor.hover();
  await expect.element(hovercard).toBeVisible();
});

test("hideOnClick keeps the hovercard hidden while the pointer moves from the ::before of the anchor into it", async () => {
  const anchor = page.getByRole("link", { name: "Ariakit guide" });
  const hovercard = page.getByRole("dialog", { name: "Guide preview" });
  await anchor.hover();
  await expect.element(hovercard).toBeVisible();
  await anchor.click();
  await expect.element(hovercard).not.toBeInTheDocument();
  const box = anchor.element().getBoundingClientRect();
  const x = box.x + box.width / 2;
  // The ::before of the anchor covers the 12px above it. Chrome fires
  // mouseleave on the anchor as the pointer moves from there into the anchor,
  // though the pointer stays on the anchor.
  await userEvent.pointer({ coords: { x, y: box.y - 6 } });
  await userEvent.pointer({ coords: { x, y: box.y + box.height / 2 } });
  // The hovercard would show after the show timeout, and no state shows that
  // the timeout passed without it.
  await new Promise((resolve) => setTimeout(resolve, SHOW_TIMEOUT + 100));
  await expect.element(hovercard).not.toBeInTheDocument();
});

import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("keeps the composer in view and the members panel above it", async () => {
  await page.viewport(1280, 800);
  const composer = page.getByRole("textbox", { name: "Message" });
  const footer = page.getByRole("contentinfo");
  const members = page.getByRole("complementary", { name: "Members" });
  // The thread is taller than the viewport, so the footer would start below it
  // without sticky positioning.
  await expect.element(composer).toBeInViewport({ ratio: 1 });
  await expect
    .element(
      page.getByRole("list", { name: "Messages" }).getByRole("listitem").last(),
    )
    .not.toBeInViewport();
  // The sticky members panel stops at the sticky footer instead of running
  // under it.
  await expect
    .poll(() => {
      const panel = getBox(members);
      const bar = getBox(footer);
      return panel.y + panel.height - bar.y;
    })
    .toBeCloseTo(0, 0);
});

test("shows a sent message above the sticky composer", async () => {
  await page.viewport(1280, 800);
  const messages = page.getByRole("list", { name: "Messages" });
  await expect
    .element(messages.getByRole("listitem").last())
    .not.toBeInViewport();
  await page.getByRole("textbox", { name: "Message" }).fill("Ship it");
  await page.getByRole("button", { name: "Send message" }).click();
  const sent = messages.getByRole("listitem").last();
  await expect.element(sent).toMatchTextContent("Ship it");
  await expect.element(sent).toBeInViewport({ ratio: 1 });
  // The message ends above the composer instead of under it.
  await expect
    .poll(() => {
      const message = getBox(sent);
      const bar = getBox(page.getByRole("contentinfo"));
      return bar.y - message.y - message.height;
    })
    .toBeGreaterThanOrEqual(0);
});

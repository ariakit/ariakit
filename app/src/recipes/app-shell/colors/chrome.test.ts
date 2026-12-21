import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("keeps a focused track above the sticky player", async () => {
  // A short viewport puts the later tracks behind the player.
  await page.viewport(1280, 600);
  const tracks = page.getByRole("main").getByRole("list");
  tracks
    .getByRole("button", { name: /Static Bloom/ })
    .element()
    .focus();
  for (let i = 0; i < 8; i++) {
    await userEvent.tab();
  }
  const focused = tracks.getByRole("button", { name: /Open Window/ });
  await expect.element(focused).toHaveFocus();
  const track = getBox(focused);
  const player = getBox(page.getByRole("contentinfo"));
  expect(track.y + track.height).toBeLessThanOrEqual(player.y);
});

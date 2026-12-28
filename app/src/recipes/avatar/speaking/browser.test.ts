import { expect, test } from "vitest";
import { commands, page } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("shows who speaks and who is muted without moving the photos", async () => {
  const items = page
    .getByRole("list", { name: "People in the call" })
    .getByRole("listitem");
  await expect.element(items.nth(1)).toMatchTextContent("Omar (speaking)");
  await expect.element(items.nth(2)).toMatchTextContent("You (muted)");
  // The photos are decorative, so they have no role to query.
  const photos = items.getByCss("img");
  const [sam, omar, you] = [photos.nth(0), photos.nth(1), photos.nth(2)];
  // The ring of the person who speaks takes no room.
  expect(getBox(omar).width).toBe(getBox(sam).width);
  expect(getBox(omar).y).toBe(getBox(sam).y);
  // In forced colors, the border of an avatar takes room, with and without a
  // ring.
  // https://github.com/ariakit/ariakit/pull/9235#discussion_r5079898092
  await commands.emulateMedia({ forcedColors: "active" });
  expect(getBox(omar).width).toBe(getBox(sam).width);
  await commands.emulateMedia({ forcedColors: "none" });
  const { x, y, width } = getBox(you);
  await page.getByRole("button", { name: "Unmute" }).click();
  await expect.element(items.nth(2)).not.toMatchTextContent("muted");
  expect(getBox(you)).toMatchObject({ x, y, width });
  await page.getByRole("button", { name: "Mute" }).click();
  await expect.element(items.nth(2)).toMatchTextContent("You (muted)");
});

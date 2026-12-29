import type { Locator } from "@playwright/test";
import { expect } from "@playwright/test";

/**
 * Checks that a failed photo that is still in the avatar paints nothing over
 * the fallback. No DOM state exposes the broken-image icon of the browser, so
 * this compares the avatar with and without the image.
 */
export async function expectNoBrokenImage(avatar: Locator) {
  // The photo is decorative, so it has no role to query.
  const photo = avatar.locator("img");
  await expect(photo).toHaveJSProperty("complete", true);
  await expect(photo).toHaveJSProperty("naturalWidth", 0);
  const withPhoto = await avatar.screenshot();
  await photo.evaluate((element) => element.remove());
  const withoutPhoto = await avatar.screenshot();
  expect(withPhoto.equals(withoutPhoto)).toBe(true);
}

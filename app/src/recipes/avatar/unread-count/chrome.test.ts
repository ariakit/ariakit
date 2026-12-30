import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("puts the unread count in the name of the link", async () => {
  const nav = page.getByRole("navigation", { name: "Messages" });
  await expect
    .element(nav.getByRole("link", { name: "Ines Laurent (3 unread)" }))
    .toHaveAccessibleDescription("Can you look at the draft?");
  await expect
    .element(nav.getByRole("link", { name: "Tom Becker (12 unread)" }))
    .toBeVisible();
  await expect
    .element(nav.getByRole("link", { name: "Omar Reyes", exact: true }))
    .toBeVisible();
});

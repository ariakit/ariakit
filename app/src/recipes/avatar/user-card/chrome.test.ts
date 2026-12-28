import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("follows and unfollows the person", async () => {
  const card = page.getByRole("article", { name: "Omar Reyes" });
  await card.getByRole("button", { name: "Follow", exact: true }).click();
  await card.getByRole("button", { name: "Unfollow" }).click();
  await expect
    .element(card.getByRole("button", { name: "Follow", exact: true }))
    .toBeVisible();
});

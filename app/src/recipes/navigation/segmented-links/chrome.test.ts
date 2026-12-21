import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("renders links in a navigation landmark and marks the current one", async () => {
  const nav = page.getByRole("navigation", { name: "Feed" });
  await expect
    .element(nav.getByRole("link", { name: "For you" }))
    .toHaveAttribute("aria-current", "page");
  await nav.getByRole("link", { name: "Following" }).click();
  await expect
    .element(nav.getByRole("link", { name: "Following" }))
    .toHaveAttribute("aria-current", "page");
  await expect
    .element(nav.getByRole("link", { name: "For you" }))
    .not.toHaveAttribute("aria-current");
});

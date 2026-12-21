import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("moves the current page to the clicked link", async () => {
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect
    .element(nav.getByRole("link", { name: "Home" }))
    .toHaveAttribute("aria-current", "page");
  await nav.getByRole("link", { name: "Inbox" }).click();
  await expect
    .element(nav.getByRole("link", { name: "Inbox" }))
    .toHaveAttribute("aria-current", "page");
  await expect
    .element(nav.getByRole("link", { name: "Home" }))
    .not.toHaveAttribute("aria-current");
});

test("describes a link by the count on its icon", async () => {
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect
    .element(nav.getByRole("link", { name: "Inbox" }))
    .toHaveAccessibleDescription("3 unread");
});

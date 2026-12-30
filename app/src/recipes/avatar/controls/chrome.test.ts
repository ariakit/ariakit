import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("keeps the avatars out of the names of the controls", async () => {
  await expect
    .element(page.getByRole("button", { name: "Acme" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Account" }))
    .toBeVisible();
  const nav = page.getByRole("navigation", { name: "Direct messages" });
  await expect
    .element(nav.getByRole("link", { name: "Hana Kobayashi" }))
    .toHaveAccessibleDescription("hana@example.com");
  await expect
    .element(nav.getByRole("link", { name: "Tom Becker" }))
    .toBeVisible();
  await expect
    .element(nav.getByText("HK"))
    .toHaveAttribute("aria-hidden", "true");
});

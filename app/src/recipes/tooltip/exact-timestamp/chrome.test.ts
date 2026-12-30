import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("shows the exact time of a relative time", async () => {
  const link = page.getByRole("link", { name: "3 hours ago" });
  await expect
    .element(link)
    .toHaveAccessibleDescription("October 25, 2026 at 12:10 PM");
  await link.hover();
  await expect
    .element(
      page.getByRole("tooltip", { name: "October 25, 2026 at 12:10 PM" }),
    )
    .toBeVisible();
  await expect
    .element(page.getByRole("link", { name: "yesterday" }))
    .toBeInTheDocument();
  await expect
    .element(page.getByRole("link", { name: "7 days ago" }))
    .toBeInTheDocument();
});

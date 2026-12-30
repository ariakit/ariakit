import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("hides the avatars and keeps the names", async () => {
  const list = page.getByRole("list", { name: "Team" });
  await expect.element(list.getByRole("listitem")).toHaveLength(3);
  await expect.element(list.getByText("Hana Kobayashi")).toBeVisible();
  await expect
    .element(list.getByText("HK"))
    .toHaveAttribute("aria-hidden", "true");
  await expect.element(list.getByRole("img")).toHaveLength(0);
});

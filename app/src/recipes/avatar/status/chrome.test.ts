import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("says each status in the text beside its avatar", async () => {
  const list = page.getByRole("list", { name: "Team" });
  const texts = [
    "Available",
    "Away for 10 minutes",
    "Busy until 3 PM",
    "Offline",
  ];
  await expect.element(list.getByRole("listitem")).toHaveLength(texts.length);
  for (const text of texts) {
    await expect.element(list.getByText(text)).toBeVisible();
  }
  // The avatars stay out of the accessibility tree.
  await expect.element(page.getByRole("img")).toHaveLength(0);
});

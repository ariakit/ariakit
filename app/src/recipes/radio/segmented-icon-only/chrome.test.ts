import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("changes the view and keeps the size of the card", async () => {
  const album = page.getByRole("region", { name: "Road trip" });
  const { height } = album.element().getBoundingClientRect();
  await expect.element(page.getByRole("radio", { name: "Grid" })).toBeChecked();
  await expect.element(album.getByRole("listitem")).toHaveLength(4);
  await page.getByRole("radio", { name: "Single" }).click();
  await expect.element(album.getByRole("listitem")).toHaveLength(1);
  expect(album.element().getBoundingClientRect().height).toBe(height);
  await page.getByRole("radio", { name: "List" }).click();
  await expect.element(album.getByRole("listitem")).toHaveLength(4);
  expect(album.element().getBoundingClientRect().height).toBe(height);
});

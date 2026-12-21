import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("orders the chapters with an ordered list", () => {
  const nav = page.getByRole("navigation", { name: "Chapters" });
  const [root, ...nested] = nav.getByRole("list").elements();
  expect(root?.tagName).toBe("OL");
  expect(nested.map((list) => list.tagName)).toEqual(["UL", "UL", "UL"]);
});

test("keeps the numbers out of the link names", async () => {
  const nav = page.getByRole("navigation", { name: "Chapters" });
  await expect
    .element(nav.getByRole("link", { name: "Basics" }))
    .toHaveAccessibleName("Basics");
  await expect
    .element(nav.getByRole("link", { name: "Working with data" }))
    .toHaveAccessibleName("Working with data");
});

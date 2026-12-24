import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("orders only the nested list of examples", () => {
  const nav = page.getByRole("navigation", { name: "On this page" });
  const lists = nav.getByRole("list").elements();
  expect(lists.map((list) => list.tagName)).toEqual(["UL", "OL", "UL", "UL"]);
});

test("keeps the numbers out of the link names", async () => {
  const nav = page.getByRole("navigation", { name: "On this page" });
  await expect
    .element(nav.getByRole("link", { name: "Card with image" }))
    .toHaveAccessibleName("Card with image");
});

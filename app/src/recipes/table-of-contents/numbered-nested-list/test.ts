import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("orders only the nested list of steps", () => {
  const nav = page.getByRole("navigation", { name: "Tutorial" });
  const lists = nav.getByRole("list").elements();
  expect(lists.map((list) => list.tagName)).toEqual(["UL", "OL"]);
});

test("keeps the numbers out of the link names", async () => {
  const nav = page.getByRole("navigation", { name: "Tutorial" });
  await expect
    .element(nav.getByRole("link", { name: "Add the database" }))
    .toHaveAccessibleName("Add the database");
});

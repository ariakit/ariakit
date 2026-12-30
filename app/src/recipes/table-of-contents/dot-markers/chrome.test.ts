import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("keeps every list unordered", () => {
  const nav = page.getByRole("navigation", { name: "On this page" });
  const lists = nav.getByRole("list").elements();
  expect(lists.map((list) => list.tagName)).toEqual(["UL", "UL", "UL"]);
});

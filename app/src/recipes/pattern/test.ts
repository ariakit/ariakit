import { q } from "@ariakit/test";
import { expect, test } from "vitest";

test("renders the hero section with its content", () => {
  const hero = q.region("Release notes");
  expect(hero.tagName).toBe("SECTION");
  expect(q.heading("Release notes")).toBeInTheDocument();
  expect(q.button("Read the changelog")).toBeInTheDocument();
});

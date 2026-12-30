import { expect, test } from "vitest";
import { page } from "vitest/browser";

const cases = [
  {
    label: "generated",
    name: "generated descendant without nested metadata",
  },
  {
    label: "partial-nested",
    name: "generated descendant with partial nested metadata",
  },
  {
    label: "explicit-nested",
    name: "explicit nested item id",
  },
  {
    label: "exact-over-prefix",
    name: "exact item after matching ancestor prefix",
  },
  {
    label: "longest-prefix",
    name: "closest ancestor after shallower prefix",
  },
] as const;

function getRenderedIndices(label: string) {
  const region = page.getByRole("region", { name: label });
  const items = region.getByRole("button").elements();
  return items.map((element) => element.getAttribute("data-index"));
}

test.each(cases)("renders active item ancestor for $name", ({ label }) => {
  expect(getRenderedIndices(label)).toEqual(["0", "1", "2"]);
});

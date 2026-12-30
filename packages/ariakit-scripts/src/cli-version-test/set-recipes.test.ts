import type { Model, Unit } from "ariakit/compose/model";
import { getModel, getVersion } from "ariakit/test-utils/fixtures";
import { expect, test } from "vitest";
import { createVariantMaker } from "./set-recipes.ts";

const model = getModel(getVersion("2026-12-01"));

/** The variants that the check gives to a style recipe. */
function makeAll(model: Model, key: string) {
  const makeVariants = createVariantMaker(model)(key, ["$kind", "$p", "$wide"]);
  return Array.from({ length: 100 }, () => makeVariants(7));
}

test("another component changes no variants of a style recipe", () => {
  const key = "styles/button.ts#button";
  const button = model.units.find((unit) => unit.key === key);
  const members = button?.recipe?.variants.filter(({ entries }) => entries);
  if (!button?.recipe || !members?.length) {
    throw new Error("The button has no variant with a list of values");
  }
  const variants = members.map((member) => {
    const [entry] = member.entries ?? [];
    return { ...member, entries: entry && [{ ...entry, key: "other" }] };
  });
  const other: Unit = {
    ...button,
    key: "styles/other.ts#other",
    module: "styles/other.ts",
    recipe: { ...button.recipe, variants },
  };
  const before = makeAll(model, key);
  const after = makeAll({ ...model, units: [...model.units, other] }, key);
  expect(after).toEqual(before);
  // The other one has them.
  expect(
    JSON.stringify(makeAll({ ...model, units: [other] }, other.key)),
  ).toContain('"other"');
});

import { getModel, getVersion } from "ariakit/test-utils/fixtures";
import { expect, test } from "vitest";
import {
  composeSets,
  findCircles,
  findIncompleteComponents,
  findLostEdits,
} from "./sets.ts";

const model = getModel(getVersion("2026-12-01"));

function getNames(sets: { name: string }[]) {
  return sets.map(({ name }) => name);
}

test("has each component, each pair, and each pair with edits", () => {
  const { main, pairs, edited } = composeSets(model);
  const count = model.components.length;
  expect(getNames(main)).toEqual([...model.components, "all components"]);
  expect(pairs).toHaveLength((count * (count - 1)) / 2);
  // Both need the style recipe of a control, which merges into each alone.
  expect(getNames(edited)).toContain("button+input, with edits in button");
  expect(getNames(edited)).toContain("button+input, with edits in input");
  // A dialog has no code of a button.
  expect(getNames(pairs)).toContain("button+dialog");
  expect(getNames(edited)).not.toContain("button+dialog, with edits in button");
});

test("finds files that import each other", () => {
  const sets = composeSets(model);
  expect(findCircles(sets)).toEqual([]);
  const pair = sets.pairs.find(({ name }) => name === "button+input");
  const files = pair?.composition.files ?? [];
  const control = files.find(({ path }) => path === "control.ts");
  control?.uses.add("button.tsx");
  expect(findCircles(sets)).toEqual([
    expect.stringMatching(/^button\+input: .+ import each other in a circle$/),
  ]);
});

test("finds a component without one of its exports", () => {
  const sets = composeSets(model);
  expect(findIncompleteComponents(model, sets)).toEqual([]);
  const card = sets.main.find(({ name }) => name === "card");
  for (const file of card?.composition.files ?? []) {
    file.pieces = file.pieces.filter(({ name }) => name !== "CardTitle");
  }
  expect(findIncompleteComponents(model, sets)).toEqual([
    "card: card has no CardTitle",
  ]);
});

test("finds code of a component that has no export", () => {
  const sets = composeSets(model);
  const card = sets.main.find(({ name }) => name === "card");
  const pieces = card?.composition.files.flatMap(({ pieces }) => pieces);
  delete pieces?.find(({ name }) => name === "CardTitle")?.isExported;
  expect(findIncompleteComponents(model, sets)).toEqual([
    "card: card has no CardTitle",
  ]);
});

test("finds a missing export of a component that came along", () => {
  const sets = composeSets(model);
  const name = "button+input, with edits in button";
  const set = sets.edited.find((set) => set.name === name);
  // Nobody asked for it, but other code needs its file.
  set?.composition.components.push("card");
  expect(findIncompleteComponents(model, sets)).toEqual([
    `${name}: card has no CardProps`,
  ]);
});

test("finds an edited style recipe that changes", () => {
  const sets = composeSets(model);
  expect(findLostEdits(sets)).toEqual([]);
  const name = "button+input, with edits in button";
  const set = sets.edited.find((set) => set.name === name);
  const pieces = set?.composition.files.flatMap(({ pieces }) => pieces) ?? [];
  const recipe = pieces.find((piece) => piece.key === set?.kept[0]?.key);
  if (!recipe) throw new Error("There is no edited style recipe");
  recipe.text = recipe.text.replace("ui-button", "ui-other");
  expect(findLostEdits(sets)).toEqual([
    `${name}: the style recipe button changes`,
  ]);
});

// Composes the files for sets of components. A project of a person has only
// some of our components, and the same component can have other code in each
// set: a button merges the style recipe of a control into its own one, and an
// input next to it needs that one in a file for both.
import { createComposer, joinPieces } from "ariakit/compose";
import type { ComposedFile, ComposedPiece, Composition } from "ariakit/compose";
import type { Model } from "ariakit/compose/model";
import { findImportLoop } from "ariakit/import-graph";
import type { ImportGraph } from "ariakit/import-graph";

export interface ComponentSet {
  /** Such as `button` or `button+input`. */
  name: string;
  /** All components of the project, as `add` saves them in `ariakit.json`. */
  components: string[];
  composition: Composition;
}

/**
 * A pair in which one component would take code out of the other one, but the
 * person edited that code, and it stays as it is.
 */
export interface EditedSet extends ComponentSet {
  /** The project with only the edited component. */
  before: ComponentSet;
  /** The edited style recipes, as they were before. */
  kept: ComposedPiece[];
}

export interface ComponentSets {
  /** Each component alone, and all together. */
  main: ComponentSet[];
  /** Each two components. */
  pairs: ComponentSet[];
  edited: EditedSet[];
}

/** The text of a file, without the format that `add` gives to new code. */
export function getText({ header, pieces }: ComposedFile) {
  return `${[header, joinPieces(pieces)].filter(Boolean).join("\n\n")}\n`;
}

export function getCodeFiles({ files }: Composition) {
  return files.filter(({ path }) => !path.endsWith(".css"));
}

/**
 * The code of a piece, without what `add` can change in edited code: whether it
 * has an export, and a comment with the name of a style recipe.
 */
export function getPieceCode({ text }: Pick<ComposedPiece, "text">) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/^export /gm, "")
    .trim();
}

function getPieces({ files }: Composition) {
  const pieces = files.flatMap((file) => file.pieces);
  return new Map(pieces.map((piece) => [piece.key, piece]));
}

/** The style recipes that a larger set takes apart. */
function getSplitRecipes(before: Composition, after: Composition) {
  const pieces = getPieces(after);
  return [...getPieces(before).values()].filter((piece) => {
    if (!piece.merged) return false;
    const next = pieces.get(piece.key);
    return !next || getPieceCode(next) !== getPieceCode(piece);
  });
}

export function composeSets(model: Model): ComponentSets {
  const composer = createComposer(model);
  const add = (name: string, names: string[], before?: ComponentSet) => {
    const components = composer.add({
      components: before?.components ?? [],
      names,
    });
    const composition = composer.compose({ components });
    return { name, components, composition };
  };
  const singles = model.components.map((name) => add(name, [name]));
  const pairs: ComponentSet[] = [];
  const edited: EditedSet[] = [];
  for (const [index, first] of singles.entries()) {
    for (const second of singles.slice(index + 1)) {
      const name = `${first.name}+${second.name}`;
      const pair = add(name, [second.name], first);
      pairs.push(pair);
      for (const before of [first, second]) {
        const kept = getSplitRecipes(before.composition, pair.composition);
        if (!kept.length) continue;
        const { components } = pair;
        const whole = Object.fromEntries(
          kept.map(({ key, merged = [] }) => [key, [...merged].sort()]),
        );
        edited.push({
          name: `${name}, with edits in ${before.name}`,
          components,
          composition: composer.compose({ components, whole }),
          before,
          kept,
        });
      }
    }
  }
  const all = add("all components", model.components);
  return { main: [...singles, all], pairs, edited };
}

/** All style recipes of a project, by their names. */
export function getRecipes({ files }: Composition) {
  const recipes = files
    .flatMap(({ pieces }) => pieces)
    .filter(({ isRecipe }) => isRecipe);
  return new Map(recipes.map((recipe) => [recipe.name, recipe]));
}

/** A style recipe with all that it extends. */
export function getRecipeChain(
  recipe: ComposedPiece,
  recipes: Map<string, ComposedPiece>,
) {
  const chain = new Set([recipe]);
  // The loop also visits what it adds.
  for (const { text } of chain) {
    const [, names = ""] = /^\s*extend: \[([^\]]*)\]/m.exec(text) ?? [];
    for (const name of names.split(",")) {
      const base = recipes.get(name.trim());
      if (!base) continue;
      chain.add(base);
    }
  }
  return [...chain];
}

/**
 * Finds files that import each other in a circle. One of them can then run
 * before what it needs is there. TypeScript finds no problem in that.
 */
export function findCircles({ main, pairs, edited }: ComponentSets) {
  const empty: ImportGraph = new Map();
  return [...main, ...pairs, ...edited].flatMap(({ name, composition }) => {
    const files = getCodeFiles(composition);
    const graph: ImportGraph = new Map(
      files.map(({ path, uses }) => [
        path,
        new Map(Array.from(uses, (target) => [target, []])),
      ]),
    );
    const loop = findImportLoop({ before: empty, after: graph, ours: empty });
    if (!loop) return [];
    return `${name}: ${loop.importer} and ${loop.imported} import each other in a circle`;
  });
}

/**
 * Finds a component whose file has not all of its exports. A component can come
 * along, because other code needs its style recipe, and then a person can use
 * all of it.
 */
export function findIncompleteComponents(
  { units }: Model,
  { main, pairs, edited }: ComponentSets,
) {
  const exported = units.filter((unit) => unit.exported);
  const byModule = Map.groupBy(exported, ({ module }) => module);
  return [...main, ...pairs, ...edited].flatMap(({ name, composition }) => {
    const files = new Map(composition.files.map((file) => [file.path, file]));
    return composition.components.flatMap((component) => {
      const { pieces = [] } = files.get(`${component}.tsx`) ?? {};
      const keys = new Set(
        pieces.filter(({ isExported }) => isExported).map(({ key }) => key),
      );
      const module = `components/${component}.ariakit.react.tsx`;
      const missing = byModule.get(module)?.find(({ key }) => !keys.has(key));
      if (!missing) return [];
      return `${name}: ${component} has no ${missing.name}`;
    });
  });
}

/** Finds a style recipe that changes, although the person edited it. */
export function findLostEdits({ edited }: ComponentSets) {
  return edited.flatMap(({ name, composition, kept }) => {
    const pieces = getPieces(composition);
    return kept.flatMap((piece) => {
      const next = pieces.get(piece.key);
      if (next && getPieceCode(next) === getPieceCode(piece)) return [];
      return `${name}: the style recipe ${piece.name} changes`;
    });
  });
}

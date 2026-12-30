// Runs the style recipes of composed files and the ones of our source with
// Clava. With the same variants, both must give the same classes and styles.
import fs from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import type { Model, Unit } from "ariakit/compose/model";
import { rolldown } from "rolldown";
import type { Project, TestVersion } from "./projects.ts";
import {
  getCodeFiles,
  getPieceCode,
  getRecipeChain,
  getRecipes,
  getText,
} from "./sets.ts";
import type { ComponentSets } from "./sets.ts";

/** How many times each style recipe gets other variants. */
const RUNS = 500;

/** The same for one that only extends other code than before. */
const REPEATED_RUNS = 10;

const SOURCE = "source";

/** Values for a variant that does not have a list of its own. */
const openValues = [
  true,
  false,
  null,
  undefined,
  0,
  1,
  80,
  "none",
  "unset",
  "auto",
  "md",
  "brand",
  "10px",
  "var(--x)",
];

type Variants = Record<string, unknown>;

interface StyleRecipe {
  variantKeys: string[];
  jsx: (variants: Variants) => { className?: string; style?: object };
  getVariants: (variants: Variants) => Variants;
}

interface RecipeModule {
  recipes: Record<string, StyleRecipe>;
  cv: (config: {
    extend: StyleRecipe[];
    defaultVariants: Variants;
  }) => StyleRecipe;
}

interface RecipeFile {
  path: string;
  text: string;
  /** The names of the style recipes in the file, by their keys. */
  names: Record<string, string>;
}

function isRecipe({ kind }: Unit) {
  return kind === "recipe" || kind === "alias";
}

/** Writes code files, and a module that exports their style recipes. */
function writeRecipes(dir: string, files: RecipeFile[]) {
  const lines = files.map(({ path, text, names }, index) => {
    // Most of them have no export.
    const entries = Object.entries(names).map(
      ([key, name]) => `  ${JSON.stringify(key)}: ${name},\n`,
    );
    const file = join(dir, path);
    fs.mkdirSync(dirname(file), { recursive: true });
    fs.writeFileSync(
      file,
      `${text}\nexport const __recipes = {\n${entries.join("")}};\n`,
    );
    return `import { __recipes as recipes${index} } from "./${path}";`;
  });
  const spreads = files.map((_, index) => `  ...recipes${index},\n`);
  const entry = join(dir, "__entry.ts");
  fs.writeFileSync(
    entry,
    `${lines.join("\n")}
export { cv } from "clava";
export const recipes = {
${spreads.join("")}};
`,
  );
  return entry;
}

function getSourceFiles({ whole, model }: TestVersion): RecipeFile[] {
  const recipes = model.units.filter(isRecipe);
  return Object.entries(whole.texts)
    .filter(([id]) => /^(?:components|utils)\/.*\.tsx?$/.test(id))
    .filter(([id]) => !id.endsWith(".server.ts"))
    .map(([path, text]) => {
      // No other file has a style recipe with the same name.
      const declared = new Set(
        Array.from(text.matchAll(/^(?:export )?const (\w+) = /gm), (match) =>
          match.at(1),
        ),
      );
      const names = recipes
        .filter(({ name }) => declared.has(name))
        .map(({ key, name }) => [key, name] as const);
      return { path, text, names: Object.fromEntries(names) };
    });
}

/**
 * The files of the sets with a style recipe that no set before them has. With
 * the same code, it can still extend other code. `repeated` has the keys of
 * those.
 */
function getSetFiles({ main, pairs, edited }: ComponentSets) {
  const known = new Set<string>();
  const addNew = (code: string) => {
    const isNew = !known.has(code);
    known.add(code);
    return isNew;
  };
  return [...main, ...pairs, ...edited].flatMap(({ name, composition }) => {
    const recipes = getRecipes(composition);
    const repeated = new Set<string>();
    const files = getCodeFiles(composition).map((file): RecipeFile => {
      const pieces = file.pieces.filter((piece) => {
        if (!piece.isRecipe) return false;
        const [code = "", ...bases] = getRecipeChain(piece, recipes).map(
          (item) => `${item.key} ${getPieceCode(item)}`,
        );
        const isNew = addNew(code);
        if (!addNew([code, ...bases].join("\n\n")) && !isNew) return false;
        if (!isNew) {
          repeated.add(piece.key);
        }
        return true;
      });
      return {
        path: file.path,
        text: getText(file),
        names: Object.fromEntries(pieces.map(({ key, name }) => [key, name])),
      };
    });
    const hasNew = files.some(({ names }) => Object.keys(names).length);
    return hasNew ? [{ name, files, repeated }] : [];
  });
}

/**
 * Numbers from 0 to 1 that are always the same for a style recipe. So a failure
 * repeats, and a new component does not change the numbers of the others.
 */
function createRandom(key: string) {
  let state = 1;
  for (const character of key) {
    state = (state * 31 + character.charCodeAt(0)) % 2_147_483_647 || 1;
  }
  return () => {
    state = (state * 48_271) % 2_147_483_647;
    return state / 2_147_483_647;
  };
}

function toValue(key: string) {
  if (key === "true") return true;
  if (key === "false") return false;
  return /^\d+$/.test(key) ? Number(key) : key;
}

/** A style recipe with all that it extends, reads, or calls. */
function getUsedUnits(units: Map<string, Unit>, key: string) {
  const keys = new Set([key]);
  const used: Unit[] = [];
  // The loop also visits what it adds.
  for (const key of keys) {
    const unit = units.get(key);
    if (!unit) continue;
    used.push(unit);
    for (const { target, type } of unit.code.names) {
      if (type) continue;
      keys.add(target);
    }
    if (unit.alias) {
      keys.add(unit.alias);
    }
  }
  return used;
}

/** All values that these units name for each variant. */
function getNamedValues(units: Unit[]) {
  const values = new Map<string, Set<unknown>>();
  const members = units.flatMap(({ recipe, members = [] }) => [
    ...(recipe?.variants ?? []),
    ...members,
  ]);
  for (const { key, shape, entries = [] } of members) {
    const set = values.get(key) ?? new Set();
    values.set(key, set);
    for (const entry of entries) {
      set.add(toValue(entry.key));
    }
    if (shape === "class") {
      set.add(true);
    }
  }
  return values;
}

/**
 * The variants that the code of these units reads. Only these can have an
 * effect on another one.
 */
function getReadVariants(units: Unit[]) {
  return new Set(
    units.flatMap(({ code }) =>
      Array.from(
        code.text.matchAll(/\bvariants\.(\$\w+)/g),
        ([, name = ""]) => name,
      ),
    ),
  );
}

/** Returns a function that makes variants for a style recipe. */
export function createVariantMaker(model: Model) {
  const units = new Map(model.units.map((unit) => [unit.key, unit]));
  const getAccepts = (key: string): Record<string, string[]> => {
    const unit = units.get(key);
    if (unit?.alias) return getAccepts(unit.alias);
    return unit?.recipe?.accepts ?? {};
  };
  return (key: string, variantKeys: string[]) => {
    const accepts = getAccepts(key);
    const random = createRandom(key);
    const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)];
    // With the values of other components, a new one would change these.
    const used = getUsedUnits(units, key);
    const namedValues = getNamedValues(used);
    const readVariants = getReadVariants(used);
    const readKeys = variantKeys.filter((name) => readVariants.has(name));
    return (max: number) => {
      const variants: Variants = {};
      const count = Math.floor(random() * max);
      for (let i = 0; i < count; i++) {
        const isRead = readKeys.length > 0 && random() < 0.8;
        const variant = pick(isRead ? readKeys : variantKeys);
        if (!variant) break;
        // Our code compares these values, and TypeScript takes no others.
        const accepted = accepts[variant]?.map((text) => JSON.parse(text));
        const named = [...(namedValues.get(variant) ?? [])];
        const isNamed = named.length > 0 && random() < 0.7;
        const values = accepted ?? (isNamed ? named : openValues);
        if (!values.length) continue;
        variants[variant] = pick(values);
      }
      return variants;
    };
  };
}

/** What a style recipe gives, without an order that has no effect. */
function getResult(recipe: StyleRecipe, variants: Variants) {
  const sort = (value: object) =>
    Object.entries(value)
      .filter(([, value]) => value !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1));
  try {
    const { className = "", style = {} } = recipe.jsx(variants);
    return JSON.stringify([
      [...new Set(className.split(/\s+/))].sort(),
      sort(style),
      sort(recipe.getVariants(variants)),
    ]);
  } catch (error) {
    // Such as for a number, where our code needs a text.
    return String(error);
  }
}

interface Variation {
  variants: Variants;
  /** The defaults of a style recipe that extends this one. */
  defaultVariants?: Variants;
}

/** The variants of a style recipe that have a computed default. */
function getComputedVariants(units: Map<string, Unit>, key: string) {
  const keys = new Set([key]);
  const variants = new Set<string>();
  // The loop also visits what it adds.
  for (const key of keys) {
    const { recipe, alias } = units.get(key) ?? {};
    for (const { key, shape } of recipe?.defaults ?? []) {
      if (shape === "static") continue;
      variants.add(key);
    }
    for (const base of alias ? [alias] : (recipe?.extends ?? [])) {
      keys.add(base);
    }
  }
  return [...variants];
}

/**
 * What a style recipe gives with the results of its computed defaults from the
 * start. Clava runs it until nothing changes, and what `refine` sets in an
 * early run stays, also when a default of another style recipe is only there in
 * a later run. A merged one has all defaults in the first run. For example, a
 * disabled segmented tab in our source fades a color that it does not have in
 * the end.
 */
function getSettledResult(
  recipe: StyleRecipe,
  variants: Variants,
  computed: string[],
) {
  const given = Object.entries(variants).filter(
    ([, value]) => value !== undefined,
  );
  try {
    const result = recipe.getVariants(variants);
    const settled = computed.map((name) => [name, result[name]]);
    return getResult(recipe, Object.fromEntries([...settled, ...given]));
  } catch (error) {
    return String(error);
  }
}

/** Leaves out each variant without which the problem stays. */
function reduceVariation(
  variation: Variation,
  hasProblem: (variation: Variation) => boolean,
) {
  let result = variation;
  for (const name of ["variants", "defaultVariants"] as const) {
    for (const key of Object.keys(result[name] ?? {})) {
      const { [key]: _, ...rest } = result[name] ?? {};
      const next = { ...result, [name]: rest };
      if (hasProblem(next)) {
        result = next;
      }
    }
  }
  return result;
}

export async function checkSetRecipes(
  { dir }: Project,
  version: TestVersion,
  sets: ComponentSets,
) {
  const root = join(dir, "sets/recipes");
  const setFiles = getSetFiles(sets);
  const input = {
    [SOURCE]: writeRecipes(join(root, SOURCE), getSourceFiles(version)),
    ...Object.fromEntries(
      setFiles.map(({ files }, index) => [
        `set-${index}`,
        writeRecipes(join(root, `set-${index}`), files),
      ]),
    ),
  };
  const isPackage = (id: string) => !/^[./]/.test(id);
  const bundle = await rolldown({ input, external: isPackage });
  await bundle.write({ dir: join(root, "dist") });
  await bundle.close();
  const load = (name: string): Promise<RecipeModule> =>
    import(pathToFileURL(join(root, "dist", `${name}.js`)).href);

  const { recipes: sources, cv } = await load(SOURCE);
  const units = new Map(version.model.units.map((unit) => [unit.key, unit]));
  const createVariants = createVariantMaker(version.model);
  const problems: string[] = [];
  for (const [index, { name, repeated }] of setFiles.entries()) {
    const { recipes } = await load(`set-${index}`);
    for (const [key, recipe] of Object.entries(recipes)) {
      const source = sources[key];
      if (!source) throw new Error(`Our source has no style recipe ${key}`);
      const [first, second] = [source, recipe].map(({ variantKeys }) =>
        [...variantKeys].sort().join(),
      );
      if (first !== second) {
        problems.push(`${name}: the style recipe ${key} has other variants`);
        continue;
      }
      const computed = getComputedVariants(units, key);
      const hasProblem = ({ variants, defaultVariants = {} }: Variation) => {
        const isExtended = Object.keys(defaultVariants).length > 0;
        const [first = source, second = recipe] = isExtended
          ? [source, recipe].map((base) =>
              cv({ extend: [base], defaultVariants }),
            )
          : [];
        const result = getResult(second, variants);
        if (getResult(first, variants) === result) return false;
        return getSettledResult(first, variants, computed) !== result;
      };
      const makeVariants = createVariants(key, source.variantKeys);
      const runs = repeated.has(key) ? REPEATED_RUNS : RUNS;
      const variations = Array.from({ length: runs }, (_, i): Variation => {
        // The first one has only the defaults.
        if (!i) return { variants: {} };
        if (i % 5) return { variants: makeVariants(7) };
        // A person can extend it, with other defaults.
        const defaultVariants = makeVariants(4);
        for (const [key, value] of Object.entries(defaultVariants)) {
          if (value !== undefined) continue;
          delete defaultVariants[key];
        }
        return { variants: makeVariants(4), defaultVariants };
      });
      const variation = variations.find(hasProblem);
      if (!variation) continue;
      const { variants, defaultVariants = {} } = reduceVariation(
        variation,
        hasProblem,
      );
      const defaults = Object.keys(defaultVariants).length
        ? ` and the default variants ${JSON.stringify(defaultVariants)}`
        : "";
      problems.push(
        `${name}: the style recipe ${key} gives other classes or styles for ${JSON.stringify(variants)}${defaults}`,
      );
    }
  }
  return problems;
}

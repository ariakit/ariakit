// Composes the files for a set of components from the model of a version. It
// reads no files. The same components always give the same files, so a project
// only needs their names in `ariakit.json`.
import { createCssFinder, createDocCssFinder } from "./find-css.ts";
import { flatten, UnsafeMerge, writeFlatRecipe } from "./flatten.ts";
import type { Layer } from "./flatten.ts";
import type { Code, CssUnit, ExternalImport, Model, Unit } from "./model.ts";

/**
 * The style recipes that stay whole because a person edited them, by their
 * keys, with the keys of the ones that merged into each. A new component that
 * needs the same code then gets its own copy, and none of them merges into
 * another one.
 */
export type Whole = Record<string, string[]>;

export interface ComposeOptions {
  /** All components of the project, such as `button`. */
  components: string[];
  whole?: Whole;
}

export interface AddOptions extends ComposeOptions {
  /** The components to add. */
  names: string[];
}

export interface ComposedPiece {
  /** The key of its unit in the model. */
  key: string;
  name: string;
  text: string;
  /** Whether the text is not as in our source, so it needs a formatter. */
  isNew?: true;
  isExported?: true;
  /** The keys of the style recipes that merged into this one. */
  merged?: string[];
  isRecipe?: true;
}

export interface ComposedFile {
  /** Such as `button.tsx` or `button.css`. All files are in one folder. */
  path: string;
  /** The imports. */
  header: string;
  pieces: ComposedPiece[];
  /** The other files that it imports, by the text in the code. */
  imports: Map<string, string>;
  /** The files that it imports, and not only their types. */
  uses: Set<string>;
  /** The names of the npm packages that it imports. */
  packages: string[];
  /** Whether it calls a hook, so that Next.js needs `"use client"`. */
  callsHook: boolean;
  /** Whether some of it needs Ariakit Plus. */
  plus: boolean;
}

export interface Composition {
  files: ComposedFile[];
  /** With the ones that nobody asked for, but whose files other code needs. */
  components: string[];
  /** The CSS files, in the order in which they must be imported. */
  styleOrder: string[];
  /**
   * The theme, and the rules for the whole page. They go into the stylesheet of
   * the person, so no file of ours has them.
   */
  globals: string;
}

/** A name that the model of the version does not have. */
export class ComposeError extends Error {
  override name = "ComposeError";
  /** The components that are not in the model. */
  readonly components: string[];
  constructor(components: string[]) {
    super(`The version has no ${components.join(", ")}`);
    this.components = components;
  }
}

/** The file with the base of the CSS. */
export const BASE_CSS = "ui.css";

function getStem(module: string) {
  return module
    .replace(/^.*\//, "")
    .replace(/(?:\.ariakit)?(?:\.react)?\.tsx?$/, "");
}

function getFolder(module: string) {
  return module.slice(0, module.indexOf("/"));
}

function componentModule(name: string) {
  return `components/${name}.ariakit.react.tsx`;
}

function isExternal(target: string) {
  return target.startsWith("~");
}

function addTo<K, V>(map: Map<K, Set<V>>, key: K, value: V) {
  const set = map.get(key) ?? new Set<V>();
  map.set(key, set.add(value));
}

function groupBy<K, V>(values: Iterable<V>, getKey: (value: V) => K) {
  const groups = new Map<K, V[]>();
  for (const value of values) {
    const key = getKey(value);
    const group = groups.get(key) ?? [];
    groups.set(key, group);
    group.push(value);
  }
  return groups;
}

interface Emitted {
  unit: Unit;
  code: Code;
  /** The style recipes that merged into it. */
  merged: string[];
  /** The style recipes that it extends. */
  bases: string[];
}

interface Selection {
  emitted: Map<string, Emitted>;
  /** The style recipe that has a merged one, by the merged one. */
  hosts: Map<string, string>;
}

interface Placed extends Selection {
  /** The file of each unit. */
  paths: Map<string, string>;
  components: string[];
}

const emptyRecipe = { extends: [], classes: [], variants: [], defaults: [] };

export function createComposer(model: Model) {
  const units = new Map(model.units.map((unit) => [unit.key, unit]));
  const knownComponents = new Set(model.components);
  const moduleRanks = new Map(
    model.modules.map((module, index) => [module, index]),
  );
  const ranks = new Map(
    model.units
      .map((unit, index) => ({ unit, index }))
      .sort((a, b) => {
        const first = moduleRanks.get(a.unit.module) ?? 0;
        const second = moduleRanks.get(b.unit.module) ?? 0;
        return first - second || a.index - b.index;
      })
      .map(({ unit }, index) => [unit.key, index]),
  );
  const cssUnits = new Map(model.css.map((unit) => [unit.key, unit]));
  const cssRanks = new Map(model.css.map((unit, index) => [unit.key, index]));
  const findCssUnits = createCssFinder(model.css);
  const findDocUnits = createDocCssFinder(model.css);
  const publicCss = new Set(model.publicCss);

  const getUnit = (key: string) => {
    const unit = units.get(key);
    if (!unit) throw new Error(`No unit ${key}`);
    return unit;
  };
  const getRank = (key: string) => ranks.get(key) ?? 0;
  const byRank = (a: string, b: string) => getRank(a) - getRank(b);
  const isRecipe = (key: string) => {
    const kind = units.get(key)?.kind;
    return kind === "recipe" || kind === "alias";
  };
  /** The style recipe that an alias stands for. */
  const resolveAlias = (key: string): string => {
    const { alias } = getUnit(key);
    return alias ? resolveAlias(alias) : key;
  };

  /** What the project can import with these components, besides their own. */
  const getPublicNames = (components: string[]) =>
    model.publicNames.flatMap(({ key, component }) =>
      components.includes(component) ? key : [],
    );

  /** Picks the units that the components need, and merges the style recipes. */
  const select = (
    components: string[],
    whole: Whole,
    names: string[],
  ): Selection => {
    // A new version can be without some of them.
    const frozen = new Map(
      Object.entries(whole)
        .filter(([key]) => isRecipe(key))
        .map(([key, merged]) => [key, new Set(merged.filter(isRecipe))]),
    );
    // An edited alias is a style recipe of its own.
    const resolve = (key: string): string => {
      const { alias } = getUnit(key);
      return alias && !frozen.has(key) ? resolve(alias) : key;
    };
    const getBases = (key: string) => {
      const { alias, recipe } = getUnit(key);
      if (alias) return [resolve(alias)];
      return (recipe?.extends ?? []).map(resolve);
    };
    const frozenBases = new Map<string, string[]>();
    const basesOf = (key: string) => frozenBases.get(key) ?? getBases(key);
    /** All style recipes that a set of them extends, with themselves. */
    const getClosure = (keys: Iterable<string>) => {
      const closure = new Set(keys);
      for (const key of closure) {
        for (const base of basesOf(key)) {
          closure.add(base);
        }
      }
      return closure;
    };
    /**
     * Whether a style recipe extends a base, or has it, because the person
     * edited one that it merged into.
     */
    const hasBase = (key: string, base: string) => {
      const closure = getClosure([key]);
      return (
        closure.has(base) ||
        [...closure].some((item) => frozen.get(item)?.has(base))
      );
    };
    /** Without a base that comes with another one already. */
    const reduceBases = (bases: string[]) =>
      bases.filter(
        (base) =>
          !bases.some((other) => other !== base && hasBase(other, base)),
      );
    /**
     * Finds a base that brings our defaults back over the ones of an edited
     * base before it. For example, an edited `floatingFrame` has its own copy
     * of `frame`, and `slotFrame` after it extends `frame` too.
     */
    const findRepeatedBase = (bases: string[]) => {
      if (!frozen.size) return;
      return bases.find((base, index) => {
        if (frozen.has(base)) return false;
        const before = getClosure(bases.slice(0, index));
        const closure = getClosure([base]);
        const inside = [...before].flatMap((key) => [
          ...(frozen.get(key) ?? []),
        ]);
        return inside.some((key) => {
          if (before.has(key)) return false;
          if (!closure.has(key)) return false;
          return !!getUnit(key).recipe?.defaults.length;
        });
      });
    };
    // A base comes before its extenders in the source.
    for (const key of [...frozen.keys()].sort(byRank)) {
      const merged = frozen.get(key) ?? new Set();
      const bases = new Set<string>();
      const inside = new Set([key]);
      for (const item of inside) {
        for (const base of getBases(item)) {
          if (merged.has(base)) {
            inside.add(base);
          } else {
            bases.add(base);
          }
        }
      }
      // Without the ones that only came with another one.
      inside.delete(key);
      frozen.set(key, inside);
      frozenBases.set(key, reduceBases([...bases]));
    }
    const allFrozenBases = new Set([...frozenBases.values()].flat());

    const modules = new Set(components.map(componentModule));
    const roots = model.units
      .filter((unit) => unit.exported && modules.has(unit.module))
      .map((unit) => unit.key);
    /** The ones that cannot merge into another one with the same result. */
    const separate = new Set<string>();
    /** The ones that only a type names, such as `typeof edge` of a helper. */
    const lonely = new Set<string>();

    /** Finds what the roots reach. */
    const reach = (getEmitted: (key: string) => Emitted) => {
      const emitted = new Map<string, Emitted>();
      const needed = new Set([...names, ...lonely]);
      const typeOnly = new Set<string>();
      const queue = [...roots, ...needed];
      const visit = (key: string) => {
        if (emitted.has(key)) return;
        const item = getEmitted(key);
        emitted.set(key, item);
        for (const { target, type, exact } of item.code.names) {
          if (target === key) continue;
          if (isExternal(target)) continue;
          if (isRecipe(target)) {
            if (type && !exact) {
              typeOnly.add(target);
              continue;
            }
            // The list of `extend` names a base once. Another use needs it.
            const uses = item.code.names.filter(
              (name) => name.target === target && !name.type,
            );
            if (!item.bases.includes(target) || uses.length > 1) {
              needed.add(target);
            }
          }
          queue.push(target);
        }
        queue.push(...item.bases);
      };
      // The loop also visits what `visit` adds.
      for (const key of queue) {
        visit(key);
      }
      return { emitted, needed, typeOnly };
    };

    // Which style recipe has a merged one. The extenders come later in the
    // source, so they have their host already.
    const getHosts = (needed: Set<string>, involved: Set<string>) => {
      const hosts = new Map<string, string>();
      const extenders = new Map<string, string[]>();
      for (const key of involved) {
        for (const base of basesOf(key)) {
          extenders.set(base, [...(extenders.get(base) ?? []), key]);
        }
      }
      for (const key of [...involved].sort(byRank).reverse()) {
        const parents = extenders.get(key) ?? [];
        const found = new Set(
          parents.map((parent) => hosts.get(parent) ?? parent),
        );
        const [host] = found;
        const isApart =
          needed.has(key) ||
          separate.has(key) ||
          frozen.has(key) ||
          allFrozenBases.has(key) ||
          found.size !== 1;
        hosts.set(key, isApart || !host ? key : host);
      }
      return hosts;
    };

    // An edited style recipe can be the only one that has another one.
    const getOwner = (key: string) =>
      [...frozen].find(([, merged]) => merged.has(key))?.[0];

    let hosts = new Map<string, string>();
    let previous = "";
    let result = reach((key) => {
      const unit = getUnit(key);
      return { unit, code: unit.code, merged: [], bases: getBases(key) };
    });

    /**
     * Finds a style recipe whose merge gives a type that needs itself. A helper
     * can have the type of a style recipe, such as `typeof selected`. When this
     * one merges into `button`, and `button` returns a value of the helper,
     * then the type of `button` needs the type of `button`.
     */
    const findTypeLoop = (emitted: Map<string, Emitted>) => {
      for (const [key, { code }] of emitted) {
        if (!isRecipe(key)) continue;
        const helpers = new Set(
          code.names.flatMap(({ target, returned }) =>
            returned && !isExternal(target) && !isRecipe(target) ? target : [],
          ),
        );
        // A set also visits what the loop adds.
        for (const helper of helpers) {
          for (const { target, type } of getUnit(helper).code.names) {
            if (isExternal(target)) continue;
            if (!isRecipe(target)) {
              helpers.add(target);
              continue;
            }
            const host = hosts.get(target) ?? target;
            if (!type || host === target) continue;
            if (getClosure([host]).has(key)) return target;
          }
        }
      }
      return;
    };

    /**
     * Finds the fixed defaults that a project would not get. An edited style
     * recipe has its own copy of what merged into it, such as of `layer`. After
     * another base that extends `layer` too, the defaults of that copy win.
     * `layers` has our source, in the order in which Clava applies it.
     *
     * With two edited bases, this gives our default also when the person
     * changed it. It does not find a default that a computed one of the same
     * variant hides, which none of our components has.
     */
    const getLostDefaults = (layers: Layer[], bases: string[]) => {
      if (!frozen.size) return [];
      const applied: Layer[] = [];
      const visited = new Set<string>();
      const visit = (key: string) => {
        if (visited.has(key)) return;
        visited.add(key);
        basesOf(key).forEach(visit);
        const inside = frozen.get(key);
        applied.push(
          ...layers.filter(
            (layer) => layer.key === key || inside?.has(layer.key),
          ),
        );
      };
      bases.forEach(visit);
      const findDefault = (list: Layer[], name: string) =>
        list
          .flatMap(({ recipe }) => recipe.defaults)
          .findLast(({ key, shape }) => key === name && shape === "static");
      const own = layers.filter(({ apart }) => !apart);
      const names = new Set(
        applied.flatMap(({ recipe }) => recipe.defaults.map(({ key }) => key)),
      );
      return [...names].flatMap((name) => {
        // It has one of its own.
        const isOwn = own.some(({ recipe }) =>
          recipe.defaults.some(({ key }) => key === name),
        );
        const member = findDefault(layers, name);
        if (isOwn || !member) return [];
        const text = findDefault(applied, name)?.value.text;
        return text === member.value.text ? [] : [member];
      });
    };

    /**
     * Writes a unit, with the style recipes that merge into it. `copied` has
     * the ones that merge into it although others need them too.
     */
    const flattenUnit = (key: string, copied = new Set<string>()): Emitted => {
      const getHost = (item: string) => hosts.get(item) ?? item;
      const unit = getUnit(key);
      const plain = { unit, code: unit.code, merged: [], bases: getBases(key) };
      const isPlainAlias =
        unit.alias && !frozen.has(key) && getHost(resolve(key)) !== key;
      if (isPlainAlias) return plain;
      // The chain in the order in which Clava applies it.
      const layers: Layer[] = [];
      const bases: string[] = [];
      const visited = new Set<string>();
      const kept = frozen.get(key);
      const isApart = (item: string) => {
        if (item === key) return false;
        if (kept) return !kept.has(item);
        const host = getHost(item);
        return host !== key && !copied.has(host);
      };
      const visit = (item: string) => {
        if (visited.has(item)) return;
        visited.add(item);
        const apart = isApart(item);
        for (const base of getBases(item)) {
          if (!apart && isApart(base) && !bases.includes(base)) {
            bases.push(base);
          }
          visit(base);
        }
        const { recipe } = getUnit(item);
        if (!recipe) return;
        layers.push({ key: item, recipe, apart });
      };
      visit(key);
      const merged = layers.filter(
        (layer) => !layer.apart && layer.key !== key,
      );
      const own = reduceBases(bases);
      const repeated = kept ? undefined : findRepeatedBase(own);
      if (repeated) {
        // With its own copy of that base, it uses the defaults of the edited
        // one. The composer does not have the text of the person, so it cannot
        // write these defaults.
        try {
          return flattenUnit(key, new Set([...copied, repeated]));
        } catch (error) {
          // Not each base can merge. Then our defaults win over edited ones.
          if (!(error instanceof UnsafeMerge)) throw error;
        }
      }
      const defaults = getLostDefaults(layers, own);
      if (!merged.length && !defaults.length) return plain;
      if (unit.alias) {
        layers.push({ key, recipe: emptyRecipe, apart: false });
      }
      const ownLayer = layers.at(-1);
      if (ownLayer && defaults.length) {
        const { recipe } = ownLayer;
        ownLayer.recipe = {
          ...recipe,
          defaults: [...defaults, ...recipe.defaults],
        };
      }
      const { accepts } = getUnit(resolveAlias(key)).recipe ?? {};
      const code = writeFlatRecipe({
        name: unit.name,
        key,
        recipe: flatten({ layers, bases: own, getUnit, accepts }),
        getName: (base) => getUnit(base).name,
      });
      return {
        unit,
        code,
        merged: merged.map((layer) => layer.key),
        bases: own,
      };
    };

    // Each pass takes something apart or changes nothing, so a few are enough.
    for (let pass = 0; ; pass++) {
      if (pass > 100) throw new Error(`${components.join(", ")} never end`);
      const recipes = [...result.emitted.keys()].filter(isRecipe);
      const involved = getClosure([...recipes, ...lonely]);
      for (const key of result.typeOnly) {
        // With one in an edited style recipe and one in another, the type of
        // neither fits the variants of both.
        if (involved.has(key) !== !!getOwner(key)) continue;
        lonely.add(key);
      }
      for (const key of getClosure(lonely)) {
        involved.add(key);
      }
      hosts = getHosts(new Set([...result.needed, ...lonely]), involved);
      for (const key of result.typeOnly) {
        const owner = getOwner(key);
        if (involved.has(key) || !owner) continue;
        hosts.set(key, owner);
      }
      let current = "";
      try {
        result = reach((key) => {
          current = key;
          if (isRecipe(key)) return flattenUnit(key);
          const unit = getUnit(key);
          return { unit, code: unit.code, merged: [], bases: [] };
        });
      } catch (error) {
        if (!(error instanceof UnsafeMerge)) throw error;
        const merged = whole[current] ?? [];
        if (merged.includes(error.recipe)) {
          // In a new version, an edited style recipe cannot always have all
          // that it had before. Then it extends that one.
          const rest = merged.filter((key) => key !== error.recipe);
          return select(components, { ...whole, [current]: rest }, names);
        }
        if (separate.has(error.recipe)) throw error;
        separate.add(error.recipe);
        continue;
      }
      const { emitted, typeOnly } = result;
      // When all that extend it have their own copy, a type can still name it.
      const missing = [...typeOnly].filter((key) => {
        const host = hosts.get(key);
        return host != null && !emitted.has(host);
      });
      if (missing.length) {
        missing.forEach((key) => lonely.add(key));
        continue;
      }
      const loop = findTypeLoop(emitted);
      if (loop) {
        separate.add(loop);
        continue;
      }
      const state = [
        ...[...result.emitted.keys()].sort(),
        ...[...hosts].map(([key, host]) => `${key}>${host}`).sort(),
      ].join();
      if (state === previous) break;
      previous = state;
    }
    return { emitted: result.emitted, hosts };
  };

  /** The units that call a hook, also through another unit. */
  const hookUnits = new Set(
    model.units.filter((unit) => unit.callsHook).map((unit) => unit.key),
  );
  for (let size = -1; size !== hookUnits.size;) {
    size = hookUnits.size;
    for (const { key, code } of model.units) {
      const callsHook = code.names.some(
        ({ target, type }) => !type && hookUnits.has(target),
      );
      if (callsHook) {
        hookUnits.add(key);
      }
    }
  }

  /**
   * The file of a unit that several files use. A style recipe of a component is
   * in the file of the component, such as `frame` in `frame.tsx`. With a
   * `frame.ts` next to it, an import of `./frame` would find the wrong one.
   */
  const getModulePath = (key: string) => {
    const { module } = getUnit(key);
    const stem = getStem(module);
    const folder = getFolder(module);
    if (folder === "components") return `${stem}.tsx`;
    if (folder === "styles") {
      return knownComponents.has(stem) ? `${stem}.tsx` : `${stem}.ts`;
    }
    // Next.js needs `"use client"` for a file with hooks, and a style recipe
    // must work on the server too.
    return hookUnits.has(key) ? "hooks.ts" : "ui.ts";
  };

  /**
   * Decides the file of each unit. What only one file uses goes into that one,
   * and the rest goes into the file of its module.
   */
  const place = ({ emitted, hosts }: Selection, components: string[]) => {
    const users = new Map<string, Set<string>>();
    for (const [key, { code }] of emitted) {
      for (const { target } of code.names) {
        if (isExternal(target)) continue;
        const owner = hosts.get(target) ?? target;
        if (owner === key) continue;
        addTo(users, owner, key);
      }
    }
    const paths = new Map<string, string>();
    const modules = new Set(components.map(componentModule));
    const names = getPublicNames(components);
    for (const key of emitted.keys()) {
      // The project imports the names too, so no file has them for itself.
      if (!modules.has(getUnit(key).module) && !names.includes(key)) continue;
      paths.set(key, getModulePath(key));
    }
    const fixed = new Set(paths.keys());
    for (let hasChanged = true; hasChanged;) {
      hasChanged = false;
      for (const key of emitted.keys()) {
        if (fixed.has(key)) continue;
        const found = new Set<string>();
        for (const user of users.get(key) ?? []) {
          const path = paths.get(user);
          if (path) {
            found.add(path);
          }
        }
        const [first] = found;
        if (!first) continue;
        const next = found.size > 1 ? getModulePath(key) : first;
        if (paths.get(key) === next) continue;
        paths.set(key, next);
        hasChanged = true;
      }
    }
    return paths;
  };

  /**
   * A file of a component has the whole component. So when other code needs its
   * file, such as `frame.tsx`, the project has that component too, and the code
   * for it can need more of them.
   */
  const expand = (names: Iterable<string>, whole: Whole): Placed => {
    // Sorted, so that the order of the names has no effect on the files.
    let components = [...new Set(names)].sort();
    for (;;) {
      const missing = components.filter((name) => !knownComponents.has(name));
      if (missing.length) throw new ComposeError(missing);
      const names = getPublicNames(components);
      const selection = select(components, whole, names);
      const paths = place(selection, components);
      const found = new Set(components);
      for (const path of paths.values()) {
        const name = path.replace(/\.tsx$/, "");
        if (knownComponents.has(name)) {
          found.add(name);
        }
      }
      if (found.size === components.length) {
        return { ...selection, paths, components };
      }
      components = [...found].sort();
    }
  };

  /**
   * Returns the components of a project after an `add`. People can use one that
   * came along, so all components of before stay.
   */
  const add = ({ components, names, whole = {} }: AddOptions) => {
    let result = components;
    for (const name of names) {
      if (result.includes(name)) continue;
      const asked = [...result, name];
      let expanded = expand(asked, whole).components;
      // One that came along early can be needless when the others are there.
      // All that are needed come back.
      for (const other of expanded.filter((other) => !asked.includes(other))) {
        const rest = expanded.filter((item) => item !== other);
        const next = expand(rest, whole).components;
        if (next.includes(other)) continue;
        expanded = next;
      }
      result = expanded;
    }
    return result;
  };

  /** Writes the files of a selection. `names` are what the project imports. */
  const writeFiles = ({ emitted, hosts, paths }: Placed, names: string[]) => {
    const getOwner = (key: string) => hosts.get(key) ?? key;
    const getName = (key: string) => getUnit(getOwner(key)).name;
    const getPath = (key: string) => {
      const path = paths.get(getOwner(key));
      if (!path) throw new Error(`${key} has no file`);
      return path;
    };

    // The comments name style recipes that merged into another one. Only the
    // names of the same file change, so that a comment stays the same when a
    // component comes that has nothing to do with it.
    const renamedByPath = new Map<string, Map<string, string>>();
    for (const key of hosts.keys()) {
      const { name } = getUnit(key);
      const next = getName(key);
      const path = paths.get(getOwner(key));
      if (name === next || !path) continue;
      const renamed = renamedByPath.get(path) ?? new Map<string, string>();
      renamedByPath.set(path, renamed.set(name, next));
    }

    const exportedKeys = new Set(names);
    for (const [key, { code }] of emitted) {
      for (const { target } of code.names) {
        if (isExternal(target)) continue;
        if (getPath(target) === getPath(key)) continue;
        exportedKeys.add(getOwner(target));
      }
    }

    const keysByPath = groupBy([...emitted.keys()].sort(byRank), getPath);
    const files: ComposedFile[] = [];
    const cssUsers = new Map<string, Set<string>>();
    for (const [path, keys] of keysByPath) {
      const renamed = renamedByPath.get(path);
      const imports = createImports();
      const pieces = keys.map((key): ComposedPiece => {
        const { unit, code, merged } = emitted.get(key) ?? {};
        if (!unit || !code) throw new Error(`No code for ${key}`);
        let text = "";
        let position = 0;
        const names = [...code.names].sort((a, b) => a.start - b.start);
        for (const { target, start, end, type, shorthand } of names) {
          text += code.text.slice(position, start);
          position = end;
          const old = code.text.slice(start, end);
          if (isExternal(target)) {
            const external = model.externals[target];
            if (!external) throw new Error(`No import ${target}`);
            imports.addExternal(external, !!type);
            text += old;
            continue;
          }
          const next = getName(target);
          if (getPath(target) !== path) {
            imports.addFile(getPath(target), next, !!type);
          }
          text += shorthand && next !== old ? `${old}: ${next}` : next;
        }
        text += code.text.slice(position);

        const isComponent = getFolder(unit.module) === "components";
        const cssKeys = [
          ...findCssUnits(stripComments(code.text)),
          // The examples of a component can show a class to people.
          ...(isComponent ? findDocUnits(unit.doc) : []),
        ];
        for (const cssKey of cssKeys) {
          addTo(cssUsers, cssKey, path);
        }
        // A helper of a style recipe is not for the code of a person.
        const isOwn =
          unit.exported &&
          (isComponent || isRecipe(key)) &&
          `${getStem(unit.module)}.tsx` === path;
        const isExported =
          unit.kind !== "reexport" && (isOwn || exportedKeys.has(key));
        const doc = fixComments(unit.doc, renamed);
        // Only the first overload has no `export` yet.
        const exported = isExported
          ? `export ${text}`
          : text.replaceAll("\nexport function", "\nfunction");
        const start = doc ? `${doc}\n` : "";
        const pieceText = `${start}${fixComments(exported, renamed)}`;
        return {
          key,
          name: getName(key),
          text: pieceText,
          ...(pieceText !== getSourceText(unit) && { isNew: true as const }),
          ...((isExported || unit.kind === "reexport") && {
            isExported: true as const,
          }),
          ...(merged?.length && { merged }),
          ...(isRecipe(key) && { isRecipe: true as const }),
        };
      });
      const pieceUnits = keys.map(getUnit);
      files.push({
        path,
        pieces,
        ...imports.print(),
        callsHook: pieceUnits.some((unit) => unit.callsHook),
        plus: pieceUnits.some((unit) => unit.plus),
      });
    }
    return { files, cssUsers };
  };

  const compose = ({ components: names, whole = {} }: ComposeOptions) => {
    const placed = expand(names, whole);
    const { components } = placed;
    const { files, cssUsers } = writeFiles(placed, getPublicNames(components));
    for (const key of publicCss) {
      addTo(cssUsers, key, BASE_CSS);
    }
    const css = composeCss(cssUsers);
    const result: Composition = {
      files: [...files, ...css.files].sort((a, b) =>
        a.path < b.path ? -1 : 1,
      ),
      components,
      styleOrder: css.styleOrder,
      globals: css.globals,
    };
    return result;
  };

  const composeCss = (fileUsers: Map<string, Set<string>>) => {
    // Each unit with the code files that need it, also through other units.
    const users = new Map<string, Set<string>>();
    const queue = [...fileUsers.keys()];
    for (const [key, set] of fileUsers) {
      users.set(key, new Set(set));
    }
    // The loop also visits what it adds.
    for (const key of queue) {
      for (const target of cssUnits.get(key)?.uses ?? []) {
        const size = users.get(target)?.size;
        for (const user of users.get(key) ?? []) {
          addTo(users, target, user);
        }
        if (users.get(target)?.size !== size) {
          queue.push(target);
        }
      }
    }
    const getPath = (unit: CssUnit) => {
      const [file = "", ...others] = users.get(unit.key) ?? [];
      // The base of the CSS stays together, as the utils in `ui.ts`.
      const isBase = unit.file === BASE_CSS || publicCss.has(unit.key);
      if (isBase) return BASE_CSS;
      if (others.length || /^(?:ui|hooks)\.ts$/.test(file)) return unit.file;
      return file.replace(/\.tsx?$/, ".css");
    };
    const live = model.css.filter(
      (unit) => unit.kind !== "global" && users.has(unit.key),
    );
    const cssPaths = new Map(live.map((unit) => [unit.key, getPath(unit)]));
    // Tailwind orders the classes by the place of their custom variant. A
    // variant must stay before another one that comes later in the source, for
    // an element that has both.
    const variants = live.filter(({ kind }) => kind === "variant");
    for (const unit of variants) {
      const own = users.get(unit.key) ?? new Set();
      const isBefore = variants.some(
        (other) =>
          cssPaths.get(other.key) !== cssPaths.get(unit.key) &&
          (cssRanks.get(other.key) ?? 0) > (cssRanks.get(unit.key) ?? 0) &&
          [...(users.get(other.key) ?? [])].some((user) => own.has(user)),
      );
      if (isBefore) {
        cssPaths.set(unit.key, unit.file);
      }
    }
    const writePieces = (list: CssUnit[]) => {
      const owners = new Set<string>();
      return list.map((unit): ComposedPiece => {
        // The comment of a group goes above the first one that stays.
        const owner = unit.group ?? unit.key;
        const comment = owners.has(owner) ? "" : cssUnits.get(owner)?.comment;
        owners.add(owner);
        const start = comment ? `${comment}\n` : "";
        const name = unit.declares[0] ?? unit.key;
        return { key: unit.key, name, text: `${start}${unit.text}` };
      });
    };
    const byPath = groupBy(live, (unit) => cssPaths.get(unit.key) ?? "");
    if (!byPath.has(BASE_CSS)) {
      byPath.set(BASE_CSS, []);
    }
    const files = Array.from(byPath, ([path, list]): ComposedFile => ({
      path,
      header: path === BASE_CSS ? '@import "@ariakit/tailwind";' : "",
      pieces: writePieces(list),
      imports: new Map(),
      uses: new Set(),
      packages: path === BASE_CSS ? ["@ariakit/tailwind"] : [],
      callsHook: false,
      plus: list.some((unit) => unit.plus),
    }));
    const getOrder = (path: string) => {
      const [first] = byPath.get(path) ?? [];
      return path === BASE_CSS || !first ? -1 : (cssRanks.get(first.key) ?? 0);
    };
    const globals = model.css.filter(({ kind }) => kind === "global");
    return {
      files,
      styleOrder: [...byPath.keys()].sort((a, b) => getOrder(a) - getOrder(b)),
      globals: joinPieces(writePieces(globals)),
    };
  };

  /**
   * Composes one file with all code of a module in it, such as a helper that
   * only runs on the server. It imports no file of ours, because those are for
   * the client.
   */
  const composeModule = (module: string) => {
    const names = model.units.flatMap((unit) =>
      unit.module === module && unit.exported ? unit.key : [],
    );
    const selection = select([], {}, names);
    const path = module.replace(/^.*\//, "");
    const paths = new Map(
      Array.from(selection.emitted.keys(), (key) => [key, path] as const),
    );
    const [file] = writeFiles(
      { ...selection, paths, components: [] },
      names,
    ).files;
    if (!file) throw new Error(`The version has no ${module}`);
    return file;
  };

  return { add, compose, composeModule };
}

/** The text of a unit as our source has it. */
function getSourceText({ doc, exported, kind, code }: Unit) {
  const isExported = exported && kind !== "reexport";
  return `${doc ? `${doc}\n` : ""}${isExported ? "export " : ""}${code.text}`;
}

/** Writes the new names of style recipes into the comments that name them. */
function fixComments(text: string, renamed?: Map<string, string>) {
  if (!renamed) return text;
  return text.replace(
    /(\b[Aa] )?`([\w$]+)`/g,
    (match, article: string | undefined, name: string) => {
      const next = renamed.get(name);
      // One word, such as `tint`, can also be a value of a variant.
      if (!next || !/[A-Z]/.test(name)) return match;
      if (!article) return `\`${next}\``;
      const isVowel = /^[aeiou]/.test(next);
      return `${article.charAt(0)}${isVowel ? "n" : ""} \`${next}\``;
    },
  );
}

/** A comment can name a class that the code does not use. */
function stripComments(text: string) {
  return text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

/** One text from the pieces of a file. */
export function joinPieces(pieces: Pick<ComposedPiece, "text">[]) {
  return pieces.map(({ text }) => text).join("\n\n");
}

interface ImportEntry {
  namespaces: Map<string, boolean>;
  names: Map<string, { imported: string; type: boolean }>;
}

type ImportMap = Map<string, ImportEntry>;

/** Collects the imports of a file. A value import covers the type one. */
function createImports() {
  const packages: ImportMap = new Map();
  const files: ImportMap = new Map();
  const getEntry = (map: ImportMap, key: string) => {
    const entry = map.get(key) ?? { namespaces: new Map(), names: new Map() };
    map.set(key, entry);
    return entry;
  };
  const isTypeOnly = ({ namespaces, names }: ImportEntry) =>
    [...namespaces.values()].every(Boolean) &&
    [...names.values()].every(({ type }) => type);
  const getFileText = (path: string) => `./${path}`;
  return {
    addExternal({ module, imported, local }: ExternalImport, type: boolean) {
      const { namespaces, names } = getEntry(packages, module);
      if (imported === "*") {
        namespaces.set(local, (namespaces.get(local) ?? true) && type);
        return;
      }
      const previous = names.get(local)?.type ?? true;
      names.set(local, { imported, type: previous && type });
    },
    addFile(path: string, name: string, type: boolean) {
      const { names } = getEntry(files, path);
      const previous = names.get(name)?.type ?? true;
      names.set(name, { imported: name, type: previous && type });
    },
    print() {
      const compare = ([a]: [string, unknown], [b]: [string, unknown]) =>
        a < b ? -1 : 1;
      const filePaths = [...files].sort(compare);
      const lines = [
        ...[...packages].sort(compare),
        ...filePaths.map(
          ([path, entry]) => [getFileText(path), entry] as const,
        ),
      ].flatMap(([from, entry]) => printImports(from, entry));
      return {
        header: lines.join("\n"),
        imports: new Map(
          filePaths.map(([path]) => [getFileText(path), path] as const),
        ),
        uses: new Set(
          filePaths.flatMap(([path, entry]) => (isTypeOnly(entry) ? [] : path)),
        ),
        packages: [...packages.keys()].sort(),
      };
    },
  };
}

function printImports(from: string, { namespaces, names }: ImportEntry) {
  const end = `from ${JSON.stringify(from)};`;
  const lines = Array.from(
    namespaces,
    ([name, type]) => `import ${type ? "type " : ""}* as ${name} ${end}`,
  );
  const list = [...names].sort(([a], [b]) => {
    const [first, second] = [a.toLowerCase(), b.toLowerCase()];
    if (first === second) return a < b ? -1 : 1;
    return first < second ? -1 : 1;
  });
  for (const isType of [true, false]) {
    const group = list.filter(([, { type }]) => type === isType);
    if (!group.length) continue;
    const text = group
      .map(([local, { imported }]) =>
        local === imported ? local : `${imported} as ${local}`,
      )
      .join(", ");
    lines.push(`import ${isType ? "type " : ""}{ ${text} } ${end}`);
  }
  return lines;
}

import type { CssUnit } from "./model.ts";

/**
 * Returns a function that finds the CSS units that a text needs. A class in a
 * selector, such as `.ui-control`, needs none, because it only looks for
 * elements.
 */
export function createCssFinder(units: Array<Omit<CssUnit, "uses">>) {
  const byName = new Map<string, string[]>();
  for (const unit of units) {
    for (const name of unit.declares) {
      byName.set(name, [...(byName.get(name) ?? []), unit.key]);
    }
  }
  return (text: string) => {
    const found = new Set<string>();
    const add = (name = "") => {
      for (const key of byName.get(name) ?? []) {
        found.add(key);
      }
    };
    // Also in the middle of a word, such as `group-ui-selected/control`. A name
    // can have a modifier, such as `ui-slot-frame-slot--stack`.
    for (const match of text.matchAll(
      /(?<![\w.])(?:[a-z@]+-)*?((ui-[a-z\d]+(?:-[a-z\d]+)*)(?:--[a-z\d]+(?:-[a-z\d]+)*)?)/g,
    )) {
      add(match[1]);
      add(match[2]);
    }
    for (const match of text.matchAll(/--[a-z_][\w-]*/g)) {
      add(match[0]);
    }
    // The animations of a theme, such as `animate-ui-progress`.
    for (const match of text.matchAll(/(?<![\w-])animate-([a-z\d-]+)/g)) {
      add(`--animate-${match[1]}`);
    }
    return [...found];
  };
}

/**
 * Custom variants that share one comment, such as the one of each size of a
 * shell. Only the first one has the comment.
 */
function getVariantFamilies(css: CssUnit[]) {
  const families = new Map<string, string[]>();
  let family: string[] = [];
  for (const [index, unit] of css.entries()) {
    if (unit.kind !== "variant") continue;
    const previous = css[index - 1];
    const continues =
      previous?.kind === "variant" &&
      previous.file === unit.file &&
      !unit.comment;
    family = continues ? family : [];
    family.push(unit.key);
    families.set(unit.key, family);
  }
  return families;
}

/**
 * Returns a function that finds the CSS that the docs of a component tell
 * people to use. The docs name one custom variant, such as `ui-shell-3xl:`, for
 * all of the same family.
 */
export function createDocCssFinder(units: CssUnit[]) {
  const findCssUnits = createCssFinder(units);
  const families = getVariantFamilies(units);
  return (doc: string) =>
    findCssUnits(doc).flatMap((key) => families.get(key) ?? [key]);
}

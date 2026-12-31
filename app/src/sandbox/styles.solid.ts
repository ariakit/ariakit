import type { JSX } from "@solidjs/web";
import type { HTMLObjProps } from "clava";

// Solid diffs a style object by property. A string rewrites cssText whenever
// another spread prop changes, even when only aria-invalid changed.
export function styles<Props>(
  recipe: { htmlObj: (props?: Props) => HTMLObjProps },
  props?: NoInfer<Props>,
) {
  // Clava permits numbers for lengths. Solid expects lengths with units. These
  // recipes supply CSS units for all nonzero lengths.
  return recipe.htmlObj(props) as { class: string; style: JSX.CSSProperties };
}

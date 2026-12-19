import { version } from "react";
import { addStyle } from "#app/test-utils/browser.ts";

export const isReact18 = version.startsWith("18.");

// Measuring several nested grids at once reaches React 18's update limit. Keep
// the shelves hidden unless the test exercises one of them.
export function hideShelves() {
  if (isReact18) addStyle(".shelves-scroller { display: none; }");
}

export function showShelves(name: "Shelves" | "Measured") {
  if (!isReact18) return;
  addStyle(`
    .measured-grid-scroller { display: none; }
    .shelves-scroller:has([aria-label^="${name}"]) { display: block; }
  `);
}

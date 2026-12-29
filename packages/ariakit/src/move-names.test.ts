import { expect, test } from "vitest";
import type { Unit } from "./compose/model.ts";
import { findMovedKeys } from "./move-names.ts";

/**
 * Units from names such as `a.ts#name`, with `export` for the exports, and with
 * the code after an equals sign.
 */
function createUnits(...names: string[]) {
  return names.map((text): Unit => {
    const [key = "", code = ""] = text.replace("export ", "").split(" = ");
    const [module = "", name = ""] = key.split("#");
    return {
      key,
      name,
      module,
      kind: "function",
      exported: text.startsWith("export "),
      doc: "",
      code: { text: code, names: [] },
    };
  });
}

test("a helper follows its code, or the exports of its own file", () => {
  const before = createUnits(
    "export old.ts#Old",
    "old.ts#getTime",
    "stays.ts#getSize = 1",
    "stays.ts#isVisible = 1",
    "export stays.ts#Stays",
  );
  const after = createUnits(
    "export new.ts#Old",
    "new.ts#getTime",
    // Another helper that only has the same name.
    "new.ts#getSize = 2",
    // Now more files use it.
    "export shared.ts#isVisible = 1",
    "export stays.ts#Stays",
  );
  expect([...findMovedKeys(before, after)]).toEqual([
    ["old.ts#Old", "new.ts#Old"],
    ["old.ts#getTime", "new.ts#getTime"],
    ["stays.ts#isVisible", "shared.ts#isVisible"],
  ]);
});

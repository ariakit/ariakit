import { expect, test } from "vitest";
import { createImportGraph, findImportLoop } from "./import-graph.ts";

function createGraph(files: Record<string, string>) {
  const texts = Object.entries(files).map(
    ([name, text]) => [`src/ui/${name}`, text] as const,
  );
  return createImportGraph(texts, "#ui");
}

const ours = {
  "a.tsx": 'import { b } from "./b.tsx";',
  "b.tsx": 'import { c } from "#ui/c";',
  "c.ts": 'import type { A } from "./a.tsx";',
};

test("reads what each file imports from the others", () => {
  const graph = createGraph({
    ...ours,
    "d.ts": 'export * from "./a";\nexport { b as d } from "@/ui/b";',
    "e.tsx": 'import { a } from "a";\nimport "./a.tsx";\nconst text = "./a";',
    "f.ts": 'import type { A } from "./a";\nimport "./a";',
    "g.ts": 'import type {} from "./a";',
  });
  const list = [...graph].map(([path, imports]) => [path, ...imports]);
  expect(list).toEqual([
    ["src/ui/a.tsx", ["src/ui/b.tsx", ["b"]]],
    ["src/ui/b.tsx", ["src/ui/c.ts", ["c"]]],
    ["src/ui/c.ts"],
    ["src/ui/d.ts", ["src/ui/a.tsx", ["*"]], ["src/ui/b.tsx", ["b"]]],
    // An import without a name runs the file too.
    ["src/ui/e.tsx", ["src/ui/a.tsx", []]],
    ["src/ui/f.ts", ["src/ui/a.tsx", []]],
    ["src/ui/g.ts"],
  ]);
});

test("finds the import of the person that closes a circle", () => {
  const before = createGraph(ours);
  const after = createGraph({
    ...ours,
    "c.ts": 'import { a, type A } from "./a.tsx";',
  });
  const loop = {
    importer: "src/ui/c.ts",
    imported: "src/ui/a.tsx",
    names: ["a"],
  };
  expect(findImportLoop({ before, after, ours: before })).toEqual(loop);
  // Also when the new import is one of ours.
  const old = createGraph({
    ...ours,
    "b.tsx": "",
    "c.ts": 'import { a } from "./a";',
  });
  expect(findImportLoop({ before: old, after, ours: before })).toEqual(loop);
});

test("a circle that is there already is not new", () => {
  const graph = createGraph({ ...ours, "c.ts": 'import { a } from "./a";' });
  const other = createGraph(ours);
  expect(
    findImportLoop({ before: graph, after: graph, ours: other }),
  ).toBeUndefined();
  expect(
    findImportLoop({ before: other, after: other, ours: other }),
  ).toBeUndefined();
});

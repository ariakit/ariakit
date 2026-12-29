import { expect, test } from "vitest";
import { createImportGraph } from "./import-graph.ts";
import { keepOrder, placeOwnCode } from "./own-code.ts";
import type { NewBlock } from "./own-code.ts";
import { splitCode } from "./split-code.ts";

const from = "old.tsx";
const brand: NewBlock = { text: 'const brand = "brand";', from };
const tone: NewBlock = { text: 'const tone = "tone";', from };

function getPiece(name: string, used: string): NewBlock {
  return {
    text: `export const ${name} = cv({ class: ${used} });`,
    from,
    key: name,
  };
}

function place(
  files: Record<string, NewBlock[]>,
  imports: Record<string, string> = {},
  homes: Record<string, string> = {},
) {
  const newBlocks = new Map(Object.entries(files));
  const graph = createImportGraph(
    Object.keys(files).map((path) => [path, imports[path] ?? ""]),
  );
  placeOwnCode({ newBlocks, from, graph, findHome: (name) => homes[name] });
  const texts = [...newBlocks].map(
    ([path, blocks]) => [path, blocks.map(({ text }) => text)] as const,
  );
  return Object.fromEntries(texts);
}

test("goes to the file that all the others can import", () => {
  const first = getPiece("first", "brand");
  const second = getPiece("second", "brand");
  const files = { [from]: [brand], "a.tsx": [first], "b.tsx": [second] };
  const imports = {
    [from]: 'import { first } from "./a.tsx";',
    "a.tsx": 'import { second } from "./b.tsx";',
  };
  expect(place(files, imports)).toEqual({
    [from]: [],
    "a.tsx": [first.text],
    "b.tsx": [brand.text, second.text],
  });
});

test("goes above the code that uses it, in the same order", () => {
  const other: NewBlock = { text: "const other = 1;" };
  const color: NewBlock = { text: "const color = `${tone} red`;", from };
  const first = getPiece("first", "[brand, color]");
  const files = { [from]: [brand, tone, color], "a.tsx": [other, first] };
  const imports = { [from]: 'import { first } from "./a.tsx";' };
  expect(place(files, imports)).toEqual({
    [from]: [],
    "a.tsx": [other.text, brand.text, tone.text, color.text, first.text],
  });
});

test("stays when the other files can import its old one", () => {
  const user: NewBlock = { text: "export const user = brand;", from };
  const first = getPiece("first", "brand");
  const files = { [from]: [brand, user, tone], "a.tsx": [first] };
  expect(place(files)[from]).toContain(brand.text);
  // The old file imports the new one, so only the new one can have it.
  const imports = { [from]: 'import { first } from "./a.tsx";' };
  expect(place(files, imports)).toEqual({
    [from]: [user.text, tone.text],
    "a.tsx": [brand.text, first.text],
  });
});

test("stays when it needs code that imports the new file", () => {
  const own: NewBlock = { text: "const brand = getBrand();", from };
  const files = { [from]: [own], "a.tsx": [getPiece("first", "brand")] };
  const imports = { [from]: 'import { first } from "./a.tsx";' };
  expect(place(files, imports, { getBrand: from })[from]).toEqual([own.text]);
});

test("types and the default export stay in the old file", () => {
  const type: NewBlock = { text: "type Brand = string;", from };
  const main: NewBlock = { text: "export default function App() {}", from };
  const first: NewBlock = {
    text: "export const first: Brand = App.name;",
    from,
    key: "first",
  };
  const files = { [from]: [type, main], "a.tsx": [first] };
  const imports = { [from]: 'import { first } from "./a.tsx";' };
  expect(place(files, imports)[from]).toEqual([type.text, main.text]);
});

test("keeps code above what uses it, as the person has it", () => {
  // The person moved our component to the start, with their code below it.
  const mine = [
    "export function App() {\n  return first;\n}",
    "const brand = 1;",
    "const unused = 2;",
    "const second = 3;",
    "const first = [brand, second];",
  ];
  const [app = "", own = "", other = "", second = "", first = ""] = mine;
  const { blocks } = splitCode(from, mine.join("\n"));
  const sort = (...texts: string[]) =>
    keepOrder({
      path: from,
      blocks: texts.map((text) => ({ text })),
      getStatements: () => blocks,
    }).map(({ text }) => text);
  // Our order, where the code of the person follows our component.
  expect(sort(first, second, app, own, other)).toEqual([
    own,
    second,
    first,
    app,
    other,
  ]);
  expect(sort(...mine)).toEqual(mine);
  // A name that is new, or that was below its user, changes nothing.
  expect(sort("const last = brand;", own)).toEqual([
    "const last = brand;",
    own,
  ]);
  expect(sort(app, first)).toEqual([app, first]);
});

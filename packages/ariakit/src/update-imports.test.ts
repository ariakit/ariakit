import { expect, test } from "vitest";
import {
  createFindImported,
  getExportedNames,
  getImportedFiles,
  getNamedImports,
  moveImports,
} from "./update-imports.ts";
import type { MovedFile } from "./update-imports.ts";

const page = "src/pages/orders.tsx";
const button = "src/components/ui/button.tsx";
const group = "src/components/ui/button-group.tsx";
const part = "src/components/ui/utils/button-part.ts";

const findImported = createFindImported({
  paths: [
    page,
    button,
    group,
    part,
    "src/components/ui/dialog.tsx",
    "src/components/ui/index.css",
    "src/lib/button.ts",
    "src/lib/menu/index.ts",
    "src/index.css",
  ],
  packages: ["react", "@acme/ui"],
});

const movedFiles = new Map<string, MovedFile>([
  [
    button,
    {
      names: new Map([
        ["ButtonGroup", group],
        ["ButtonGroupProps", group],
        ["getPart", part],
      ]),
      exportAll: [button, group, part],
    },
  ],
]);

function move(text: string, path = page, files = movedFiles) {
  return moveImports({ path, text, findImported, movedFiles: files });
}

/** Checks the new text, and that each other import stays as it is. */
function expectMove(text: string, newText: string, path = page) {
  const other = `import { useState } from "react";\n`;
  const code = "\nexport const element = <ButtonGroup />;\n";
  const result = move(other + text + code, path);
  expect(result.text).toBe(other + newText + code);
  expect(result.unsafe).toEqual([]);
  // The second time, there is nothing to do.
  expect(move(result.text, path)).toEqual({
    text: result.text,
    moved: [],
    unsafe: [],
  });
}

test("a name that moved gets an import of its own", () => {
  expectMove(
    `import { Button, ButtonGroup } from "../components/ui/button";`,
    `import { Button } from "../components/ui/button";
import { ButtonGroup } from "../components/ui/button-group";`,
  );
  expect(
    move(`import { ButtonGroup, getPart } from "../components/ui/button";`),
  ).toEqual({
    text: `import { ButtonGroup } from "../components/ui/button-group";
import { getPart } from "../components/ui/utils/button-part";`,
    moved: [
      { from: button, to: group, names: ["ButtonGroup"] },
      { from: button, to: part, names: ["getPart"] },
    ],
    unsafe: [],
  });
});

test("only the path changes when all names moved to one file", () => {
  expectMove(
    `import {
  ButtonGroup as Group, // The group, not a button
  type ButtonGroupProps,
} from "../components/ui/button"; // Ours`,
    `import {
  ButtonGroup as Group, // The group, not a button
  type ButtonGroupProps,
} from "../components/ui/button-group"; // Ours`,
  );
});

test("the import text keeps its form", () => {
  const texts = {
    "../components/ui/button.tsx": "../components/ui/button-group.tsx",
    "../components/ui/button.js": "../components/ui/button-group.js",
    "@/components/ui/button": "@/components/ui/button-group",
    "@/components/ui/button.tsx": "@/components/ui/button-group.tsx",
    "~/components/ui/button": "~/components/ui/button-group",
    "#components/ui/button": "#components/ui/button-group",
    "@acme/web/components/ui/button": "@acme/web/components/ui/button-group",
    "src/components/ui/button": "src/components/ui/button-group",
    "/src/components/ui/button": "/src/components/ui/button-group",
    "components/ui/button": "components/ui/button-group",
  };
  for (const [text, newText] of Object.entries(texts)) {
    expectMove(
      `import { ButtonGroup } from "${text}";`,
      `import { ButtonGroup } from "${newText}";`,
    );
  }
  expectMove(
    `import { ButtonGroup } from "./button";`,
    `import { ButtonGroup } from "./button-group";`,
    "src/components/ui/dialog.tsx",
  );
  expectMove(
    `import { getPart } from "@/components/ui/button.tsx";`,
    `import { getPart } from "@/components/ui/utils/button-part.ts";`,
  );
});

test("an alias that stands for our folder does not fit another folder", () => {
  const files = new Map<string, MovedFile>([
    [
      button,
      {
        names: new Map([["read", "src/lib/read.ts"]]),
        exportAll: ["src/lib/read.ts"],
      },
    ],
  ]);
  const findImported = createFindImported({ paths: [button], packages: [] });
  const text = `import { read } from "@ui/button";`;
  expect(
    moveImports({ path: page, text, findImported, movedFiles: files }).text,
  ).toBe(`import { read } from "../lib/read";`);
});

test("the lines keep the style of the person", () => {
  expectMove(
    `import {
  Button,
  ButtonGroup,
  type ButtonGroupProps,
  type ButtonProps,
} from '@/components/ui/button'`,
    `import {
  Button,
  type ButtonProps,
} from '@/components/ui/button'
import { ButtonGroup, type ButtonGroupProps } from '@/components/ui/button-group'`,
  );
  expectMove(
    `import {ButtonGroup, Button} from "@/components/ui/button"; // Ours`,
    `import {Button} from "@/components/ui/button"; // Ours
import { ButtonGroup } from "@/components/ui/button-group";`,
  );
  expectMove(
    `  import type { ButtonGroupProps, ButtonProps } from "../components/ui/button";`,
    `  import type { ButtonProps } from "../components/ui/button";
  import type { ButtonGroupProps } from "../components/ui/button-group";`,
  );
  expectMove(
    `import ui, { ButtonGroup } from "../components/ui/button";`,
    `import ui from "../components/ui/button";
import { ButtonGroup } from "../components/ui/button-group";`,
  );
  expectMove(
    `import { Button, ButtonGroup } from "../components/ui/button";\r`,
    `import { Button } from "../components/ui/button";\r
import { ButtonGroup } from "../components/ui/button-group";\r`,
  );
});

test("an export of our file changes too", () => {
  expectMove(
    `export { Button, ButtonGroup as Group } from "../components/ui/button";`,
    `export { Button } from "../components/ui/button";
export { ButtonGroup as Group } from "../components/ui/button-group";`,
  );
  const text = `export * from "./components/ui/button";
export * from "./components/ui/dialog";
`;
  const { text: newText, moved } = move(text, "src/index.ts");
  expect(newText).toBe(`export * from "./components/ui/button";
export * from "./components/ui/button-group";
export * from "./components/ui/utils/button-part";
export * from "./components/ui/dialog";
`);
  expect(moved.map(({ names }) => names)).toEqual([
    ["ButtonGroup", "ButtonGroupProps"],
    ["getPart"],
  ]);
  // The second time, there is nothing to do.
  expect(move(newText, "src/index.ts")).toEqual({
    text: newText,
    moved: [],
    unsafe: [],
  });
  const crlf = (text: string) => text.replaceAll("\n", "\r\n");
  expect(move(crlf(text), "src/index.ts").text).toBe(crlf(newText));
});

test("an export of a file that goes away has no name twice", () => {
  const text = `export * from "./components/ui/button"; // ours
export * from "./components/ui/button-group";
`;
  const moveExport = (exportAll: MovedFile["exportAll"]) => {
    const names = new Map([
      ["ButtonGroup", group],
      ["getPart", part],
    ]);
    const files = new Map([[button, { names, exportAll }]]);
    return move(text, "src/index.ts", files);
  };
  expect(moveExport([group, part])).toEqual({
    text: `export * from "./components/ui/utils/button-part"; // ours
export * from "./components/ui/button-group";
`,
    moved: [
      { from: button, to: group, names: ["ButtonGroup"] },
      { from: button, to: part, names: ["getPart"] },
    ],
    unsafe: [],
  });
  // The old file stays with all of its names.
  expect(moveExport([button])).toEqual({ text, moved: [], unsafe: [] });

  // Each new file has its export already.
  const oldLine = `export * from "./components/ui/button";\n`;
  const lines = `export * from "./components/ui/button-group";\n`;
  const names = new Map([["ButtonGroup", group]]);
  const files = new Map<string, MovedFile>([
    [button, { names, exportAll: [group] }],
  ]);
  const path = "src/index.ts";
  expect(move(oldLine + lines, path, files).text).toBe(lines);

  // The comment of a line stays.
  const comment = `${oldLine.trimEnd()} // ours\n`;
  expect(move(comment + lines, path, files).text).toBe(` // ours\n${lines}`);
  // Two files can have names in the same new file.
  const twoFiles = new Map(files).set(part, {
    names: new Map([["getPart", group]]),
    exportAll: [group],
  });
  const partLine = `export * from "./components/ui/utils/button-part";\n`;
  expect(move(oldLine + partLine, path, twoFiles).text).toBe(lines);
  // The same file with another import text is there already.
  const alias = `export * from "@/components/ui/button-group";\n`;
  expect(move(oldLine + alias, path).text).toBe(
    `${oldLine}${partLine}${alias}`,
  );
});

test("each import changes when all names of a file are in another one", () => {
  const files = new Map<string, MovedFile>([
    [
      button,
      {
        names: new Map([["ButtonGroup", group]]),
        to: group,
        exportAll: [group],
      },
    ],
  ]);
  const text = `import * as ui from "@/components/ui/button";
import { ButtonGroup, mine } from "../components/ui/button";
export * from "../components/ui/button";
const Lazy = lazy(() => import("../components/ui/button"));
`;
  expect(move(text, page, files)).toEqual({
    text: text.replaceAll("ui/button", "ui/button-group"),
    moved: Array.from({ length: 4 }, () => ({
      from: button,
      to: group,
      names: [],
    })),
    unsafe: [],
  });
});

test("a file does not import the names that it declares now", () => {
  const files = new Map<string, MovedFile>([
    [
      part,
      {
        names: new Map([
          ["getPart", button],
          ["Part", button],
          ["ButtonGroup", group],
        ]),
        exportAll: [button, group],
      },
    ],
  ]);
  const code = `export function getPart() {}\nexport interface Part {}\n`;
  const expectButton = (text: string, expected: string) => {
    expect(move(text + code, button, files).text).toBe(expected + code);
  };
  expectButton(
    `import { cv } from "clava";
import {
  getPart, // ours
  type Part,
} from "./utils/button-part";
import { useMemo } from "react";
`,
    `import { cv } from "clava";
import { useMemo } from "react";
`,
  );
  expectButton(
    `import { getPart } from "./utils/button-part"; // mine\n`,
    `// mine\n`,
  );
  expectButton(`import type { Part } from "./utils/button-part";\r\n`, "");
  expectButton(
    `import { getPart, ButtonGroup } from "./utils/button-part";\n`,
    `import { ButtonGroup } from "./button-group";\n`,
  );
  expectButton(`export { getPart } from "./utils/button-part";\n`, "");
  // The new version does not know this name.
  expectButton(
    `import { mine, getPart } from "./utils/button-part";\n`,
    `import { mine } from "./utils/button-part";\n`,
  );
  // This name is not in the file already.
  expectButton(
    `import { getPart as get } from "./utils/button-part";\n`,
    `import { getPart as get } from "./button";\n`,
  );
  expectButton(
    `export * from "./utils/button-part";\n`,
    `export * from "./button-group";\n`,
  );
  // Ours is in another file, so the person must choose one of the two.
  const doubleName = `import { ButtonGroup } from "./utils/button-part";
export function ButtonGroup() {}
`;
  expect(move(doubleName, button, files).text).toBe(
    doubleName.replace("./utils/button-part", "./button-group"),
  );
  // Another file still imports them.
  const line = `import { getPart } from "../components/ui/utils/button-part";\n`;
  expect(move(line, page, files).text).toBe(
    `import { getPart } from "../components/ui/button";\n`,
  );
  // Without the new lines, the file does not have the name.
  const own = `import { getPart } from "./utils/button-part";\nexport { getPart };\n`;
  expect(move(own, button, files).text).toContain("import { getPart }");
});

test("says which names a person has to change", () => {
  const unsafe = [{ from: button, to: group, names: ["ButtonGroup"] }];
  const texts = [
    `import * as ui from "../components/ui/button";
export const element = <ui.ButtonGroup />;
`,
    `const Group = lazy(async () => {
  const { ButtonGroup } = await import("../components/ui/button");
  return { default: ButtonGroup };
});
`,
    `const Group = lazy(() =>
  import("../components/ui/button").then((ui) => ({ default: ui.ButtonGroup })),
);
`,
    `import {
  Button, // Not a link, for example
  ButtonGroup,
} from "../components/ui/button";
`,
    `vi.mock("../components/ui/button", () => ({ ButtonGroup: "div" }));\n`,
    `jest.doMock("../components/ui/button", () => ({ ButtonGroup: "div" }));\n`,
  ];
  for (const text of texts) {
    expect(move(text)).toEqual({ text, moved: [], unsafe });
  }
});

test("does not change an import that is not ours or not clear", () => {
  const texts = [
    `import { ButtonGroup } from "@acme/ui/button";`,
    `import { ButtonGroup } from "../lib/button";`,
    `import { ButtonGroup } from "./button";`,
    // Our file or the one in `src/lib`.
    `import { ButtonGroup } from "@ui/button";`,
    `import { Button } from "../components/ui/button";`,
    `import { Button as ButtonGroup } from "../components/ui/button";`,
    `import * as ui from "../components/ui/button";
const ButtonGroup = ui.Button;`,
    `// import { ButtonGroup } from "../components/ui/button";`,
  ];
  for (const text of texts) {
    expect(move(text)).toEqual({ text, moved: [], unsafe: [] });
  }
});

test("finds the files that a file can need", () => {
  const text = `import { Menu } from "../lib/menu";
import "../index.css";
vi.mock('@/components/ui/dialog');
const path = \`./orders\`;
const text = "It isn't a path";
import { cx } from "@acme/ui/button";
`;
  expect([...getImportedFiles(page, text, findImported).keys()].sort()).toEqual(
    [
      "src/components/ui/dialog.tsx",
      "src/index.css",
      "src/lib/menu/index.ts",
      page,
    ],
  );
  // An import that is not clear can need each of them.
  const alias = `import { cx } from "@ui/button";`;
  expect([...getImportedFiles(page, alias, findImported).keys()]).toEqual([
    button,
    "src/lib/button.ts",
  ]);
  // Vite has options after the path.
  const raw = `import code from "../components/ui/button.tsx?raw";`;
  expect([...getImportedFiles(page, raw, findImported)]).toEqual([
    [button, "../components/ui/button.tsx"],
  ]);
  // A word is an import only in its place.
  const word = `export const runtime = "dialog";
const Dialog = lazy(() => import("button"));
`;
  expect([...getImportedFiles(page, word, findImported).keys()]).toEqual([
    button,
    "src/lib/button.ts",
  ]);
  // This is a function of the person, such as the one of a database.
  const call = `client.from("button");`;
  expect(getImportedFiles(page, call, findImported).size).toBe(0);
  // Only the name of the file is the same.
  const other = `import { Dialog } from "@/pages/forms/dialog";`;
  expect(getImportedFiles(page, other, findImported).size).toBe(0);
  const css = `@import "./components/ui/index.css";
.logo { background: url(./components/ui/button.tsx); }
`;
  expect([
    ...getImportedFiles("src/index.css", css, findImported).keys(),
  ]).toEqual(["src/components/ui/index.css", button]);
});

test("reads long lines", () => {
  // These are over the time limit when each part looks for its end.
  const css = `${"url(".repeat(200_000)}"./components/ui/button"`;
  expect(getImportedFiles("src/index.css", css, findImported).size).toBe(1);
  const spaces = " ".repeat(200_000);
  const line = `import { ButtonGroup } from "../components/ui/button";`;
  const rest = `${spaces}mine();`;
  expect(move(line + rest).text).toBe(
    `import { ButtonGroup } from "../components/ui/button-group";${rest}`,
  );
  const both = `import { Button, ButtonGroup } from "../components/ui/button";`;
  expect(move(both + rest).text).toBe(
    `import { Button } from "../components/ui/button";${rest}
import { ButtonGroup } from "../components/ui/button-group";`,
  );
  const star = `export * from "../components/ui/button";${rest}`;
  expect(move(star).text).toBe(
    `${star}
export * from "../components/ui/button-group";
export * from "../components/ui/utils/button-part";`,
  );
  const names = `ButtonGroup,${spaces}Button,\n`;
  expect(move(`import { ${names}} from "../components/ui/button";`).text).toBe(
    `import { Button,\n} from "../components/ui/button";
import { ButtonGroup } from "../components/ui/button-group";`,
  );
  const code = `export function${spaces};\nexport { a, ${"/* ".repeat(200_000)} };`;
  expect([...getExportedNames(code)]).toEqual(["a"]);
});

test("reads the names of the imports", () => {
  const text = `import react, { useState, type FC } from "react";
import { button as b } from "./button";
export { type } from "./type";
export { type as kind } from "./type";
import * as ui from "./ui";
`;
  expect(getNamedImports(text)).toEqual([
    { name: "useState", importText: "react" },
    { name: "FC", importText: "react" },
    { name: "button", importText: "./button" },
    { name: "type", importText: "./type" },
    { name: "type", importText: "./type" },
  ]);
});

test("reads the names of the exports", () => {
  const text = `export function a() {}
export async function b() {}
export const c = 1;
export interface D {}
export type { E, F as G } from "./e";
export { h as i, type J };
export default function K() {}
export function* L() {}
export * from "./m";
const n = "export const o = 1";
// export const p = 1;
`;
  expect([...getExportedNames(text)].join("")).toBe("abcDEGiJKL");
});

test("an import path of ariakit.json means its folder", () => {
  const paths = [
    button,
    part,
    "src/components/button.tsx",
    "src/lib/button.ts",
  ];
  const components = "src/components/ui";
  const find = createFindImported({
    paths,
    // The project can have its own name as a dependency.
    packages: ["@acme/kit"],
    folders: {
      examples: "src/components",
      components,
      styles: components,
      utils: `${components}/utils`,
    },
    imports: {
      components: "@acme/kit/components",
      utils: "@acme/kit/components/utils/",
    },
  });
  expect(find(page, "@acme/kit/components/button")).toEqual([button]);
  expect(find(page, "@acme/kit/components/button.tsx")).toEqual([button]);
  expect(find(page, "@acme/kit/components/utils/button-part")).toEqual([part]);
  expect(find(page, "@acme/kit/lib/button")).toEqual([]);
  // Another alias of the person still works.
  expect(find(page, "@/components/ui/button")).toEqual([button]);
  expect(find(page, "~/lib/button")).toEqual(["src/lib/button.ts"]);
});

test("a moved name gets the import path of its new folder", () => {
  const folders = {
    components: "src/components",
    utils: "src/lib",
    styles: "src/components",
    examples: "src",
  };
  const start = "@acme/ui/components";
  const files = ["src/components/button.tsx", "src/lib/edge.ts"] as const;
  const moveEdge = (utils?: string, newFolders = folders) => {
    const imports = { components: start, utils };
    const settings = { folders: newFolders, imports };
    return moveImports({
      ...settings,
      path: page,
      text: `import { edge } from "${start}/button";\n`,
      findImported: createFindImported({
        ...settings,
        paths: [...files],
        packages: [],
      }),
      movedFiles: new Map([
        [
          files[0],
          { names: new Map([["edge", files[1]]]), exportAll: [files[0]] },
        ],
      ]),
    }).text;
  };
  expect(moveEdge("@acme/ui/helpers")).toBe(
    `import { edge } from "@acme/ui/helpers/edge";\n`,
  );
  // Nothing says how to import the other folder from the package.
  expect(moveEdge()).toBe(`import { edge } from "../lib/edge";\n`);
  // A person can write a folder in another way in `ariakit.json`.
  const otherFolders = { components: "src/components/", utils: "./src/lib/" };
  expect(moveEdge("@acme/ui/helpers", { ...folders, ...otherFolders })).toBe(
    `import { edge } from "@acme/ui/helpers/edge";\n`,
  );
  // The folder of the helpers can have the name of a file.
  const sameName = { ...folders, components: "src", utils: "src/lib/edge" };
  expect(moveEdge("@acme/ui/helpers", sameName)).toBe(
    `import { edge } from "@acme/ui/components/lib/edge";\n`,
  );
  // The components are in the project folder, and the helpers below it.
  const root = { ...folders, components: "." };
  const imports = { components: "@acme/ui", utils: "@acme/ui/lib" };
  const settings = { folders: root, imports };
  const { text } = moveImports({
    ...settings,
    path: page,
    text: `import { edge } from "@acme/ui/button";\n`,
    findImported: createFindImported({
      ...settings,
      paths: ["button.tsx", "edge.ts"],
      packages: [],
    }),
    movedFiles: new Map([
      ["button.tsx", { names: new Map([["edge", "edge.ts"]]), exportAll: [] }],
    ]),
  });
  expect(text).toBe(`import { edge } from "@acme/ui/edge";\n`);
});

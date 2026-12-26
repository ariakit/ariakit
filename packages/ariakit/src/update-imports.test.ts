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
  const mappings = [{ name: "@ui/*", targets: ["src/components/ui/*"] }];
  const findImported = createFindImported({
    mappings,
    paths: [button],
    packages: [],
  });
  const text = `import { read } from "@ui/button";`;
  const params = { path: page, text, findImported, movedFiles: files };
  expect(moveImports({ ...params, mappings }).text).toBe(
    `import { read } from "../lib/read";`,
  );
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
  expect(move(comment + lines, path, files).text).toBe(`// ours\n${lines}`);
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

test("an `export *` that is not clear does not stand for a new file", () => {
  const other = "src/other/button-group.ts";
  const names = new Map([["ButtonGroup", group]]);
  const files = new Map([[button, { names, exportAll: [group] }]]);
  const oldLine = `export * from "./components/ui/button";\n`;
  const newLine = `export * from "./components/ui/button-group";\n`;
  const moved = [{ from: button, to: group, names: ["ButtonGroup"] }];
  const alias = `export * from "@alias/button-group";\n`;
  const ours = [button, group];
  // It has the name of one file, and then of two.
  for (const paths of [ours, [...ours, other]]) {
    const findImported = createFindImported({ paths, packages: [] });
    const params = { path: "src/index.ts", findImported, movedFiles: files };
    const moveText = (text: string) => moveImports({ ...params, text });
    const text = alias + newLine;
    expect(moveText(alias + oldLine)).toEqual({ text, moved, unsafe: [] });
    const types = alias.replaceAll("*", "type *");
    expect(moveText(types + oldLine.replaceAll("*", "type *")).text).toBe(
      types + newLine.replaceAll("*", "type *"),
    );
    // The old file can stay, with its other names.
    const exportAll = [button, group];
    const movedFiles = new Map([[button, { names, exportAll }]]);
    const moveSome = (text: string) =>
      moveImports({ ...params, movedFiles, text });
    expect(moveSome(alias + oldLine)).toEqual({
      text: alias + oldLine + newLine,
      moved,
      unsafe: [],
    });
    // Nobody knows if the names are missing when both are not clear.
    const importText = "@alias/button";
    const unclear =
      alias + oldLine.replace("./components/ui/button", importText);
    expect(moveSome(unclear)).toEqual({
      text: unclear,
      moved: [],
      unsafe: [{ from: button, to: group, names: ["ButtonGroup"], importText }],
    });
  }
});

test("an `export type *` does not stand for an `export *`", () => {
  const names = new Map([["ButtonGroup", group]]);
  const files = new Map([[button, { names, exportAll: [group] }]]);
  const moveText = (text: string) => move(text, "src/index.ts", files).text;
  const oldLine = `export * from "./components/ui/button";\n`;
  const newLine = `export * from "./components/ui/button-group";\n`;
  const oldTypes = oldLine.replaceAll("*", "type *");
  const newTypes = newLine.replaceAll("*", "type *");
  expect(moveText(newTypes + oldLine)).toBe(newTypes + newLine);
  expect(moveText(oldTypes + oldLine)).toBe(newTypes + newLine);
  // The other way around, the types are there already.
  expect(moveText(newLine + oldTypes)).toBe(newLine);
  expect(moveText(newTypes + oldTypes)).toBe(newTypes);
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
    // An example for the readers of a guide, or the text of a new file.
    `const example = \`
import { ButtonGroup } from "../components/ui/button";
\`;
`,
    `const example = \`\${start}
  import { ButtonGroup } from "../components/ui/button";\`;
`,
    `const example = 'import { ButtonGroup } from "../components/ui/button";';\n`,
    `const example = (
  <code>
    import {"{ ButtonGroup }"} from "../components/ui/button";
  </code>
);
`,
    `const label = <>Sorry :(</>;
import { ButtonGroup } from "../components/ui/button";
`,
    `import { ButtonGroup, Button } from
  // @ts-expect-error No types
  "../components/ui/button";
`,
    `declare module "./orders" {
  import { ButtonGroup } from "../components/ui/button";
}
`,
  ];
  const importText = "../components/ui/button";
  const names = ["ButtonGroup"];
  for (const text of texts) {
    expect(move(text)).toEqual({
      text,
      moved: [],
      unsafe: [{ from: button, to: group, names, importText }],
    });
  }
});

test("says which names an `export *` leaves out", () => {
  const importText = "../components/ui/button";
  const star = `export * from "${importText}";`;
  const names = ["ButtonGroup", "ButtonGroupProps"];
  const unsafe = [
    { from: button, to: group, names, importText },
    { from: button, to: part, names: ["getPart"], importText },
  ];
  const texts = [
    `const example = \`\n${star}\n\`;`,
    // The bracket looks open up to the end of the file.
    `const label = <>Sorry :(</>;\n${star}`,
  ];
  for (const text of texts) {
    expect(move(text)).toEqual({ text, moved: [], unsafe });
  }
});

test("an alias with only the name of the file can be another file", () => {
  const names = ["ButtonGroup"];
  // One of these is our file, and the other one is in `src/lib`.
  for (const importText of ["@ui/button", "#design/button", "~/button"]) {
    const unsafe = [{ from: button, to: group, names, importText }];
    const text = `import { ButtonGroup, mine } from "${importText}";`;
    expect(move(text)).toEqual({ text, moved: [], unsafe });
    const other = `import { mine } from "${importText}";`;
    expect(move(other)).toEqual({ text: other, moved: [], unsafe: [] });
    // All names of the old file, and each file that has one of them now.
    const star = `export * from "${importText}";`;
    expect(move(star)).toEqual({
      text: star,
      moved: [],
      unsafe: [
        { ...unsafe[0], names: ["ButtonGroup", "ButtonGroupProps"] },
        { from: button, to: part, names: ["getPart"], importText },
      ],
    });
  }
});

test("the settings of the project say what an import means", () => {
  const paths = [page, button, "src/controls.ts", "src/lib/button.ts"];
  const mappings = [
    { name: "#design/button", targets: ["src/controls.ts"] },
    { name: "#design/*", targets: ["src/components/ui/*.tsx"] },
    { name: "#ours", targets: ["src/components/ui/button.tsx"] },
    { name: "#built/*", targets: ["dist/*.js"] },
    { name: "#both/*", targets: ["src/components/ui/*", "src/lib/*"] },
    { name: "#other/ui/button", targets: [] },
    { name: "#kit/*", targets: [null] },
    { name: "#maybe/*", targets: [null, "src/components/ui/*"] },
    { name: "@/*", targets: ["src/*"] },
    { name: "@/ui/*", targets: ["src/components/ui/*"] },
    { name: "*", targets: ["src/components/*"] },
  ];
  const params = { paths, packages: ["ui"], mappings };
  const findImported = createFindImported(params);
  const find = (importText: string) => findImported(page, importText);
  const expectFile = (importText: string, path: string) => {
    expect(find(importText)).toEqual({ paths: [path], isSure: true });
  };
  // An exact name wins, and then the longest start.
  expectFile("#design/button", "src/controls.ts");
  expectFile("#ours", button);
  expectFile("@/ui/button", button);
  expectFile("@/ui/button.js", button);
  expectFile("@/lib/button", "src/lib/button.ts");
  // This wins over the package.
  expectFile("ui/button", button);
  expect(find("#other/ui/button")).toMatchObject({ paths: [] });
  expect(find("#kit/ui/button")).toMatchObject({ paths: [] });
  // The code of a build is not there, so the source is only a guess.
  const guess = { paths: [button], isSure: false };
  expect(find("#built/ui/button")).toEqual(guess);
  // The other place is not in the project, and it can have a file too.
  expect(find("#maybe/button")).toEqual(guess);
  expect(find("#both/button")).toEqual({
    paths: [button, "src/lib/button.ts"],
    isSure: false,
  });

  const move = (importText: string) => {
    const text = `import { ButtonGroup, getPart } from "${importText}";`;
    return moveImports({
      path: page,
      text,
      findImported,
      movedFiles,
      mappings,
    });
  };
  expect(move("@/ui/button").text).toBe(
    `import { ButtonGroup } from "@/ui/button-group";
import { getPart } from "@/ui/utils/button-part";`,
  );
  // This name says nothing about the new files.
  expect(move("#ours").text).toBe(
    `import { ButtonGroup } from "../components/ui/button-group";
import { getPart } from "../components/ui/utils/button-part";`,
  );
  expect(move("#design/button").unsafe).toEqual([]);
  expect(move("#design/button").moved).toEqual([]);
});

test("an import path has the ending of its mapping", () => {
  const mappings = [{ name: "#ui/*", targets: ["src/components/ui/*.tsx"] }];
  const params = { mappings, paths: [button], packages: [] };
  const findImported = createFindImported(params);
  const text = `import { ButtonGroup, getPart } from "#ui/button";`;
  // The other file ends with `.ts`, so `#ui/` cannot lead to it.
  expect(
    moveImports({ path: page, text, findImported, movedFiles, mappings }).text,
  ).toBe(`import { ButtonGroup } from "#ui/button-group";
import { getPart } from "../components/ui/utils/button-part";`);
});

test("the imports of other kinds of files change", () => {
  const ours = `import { ButtonGroup } from "../components/ui/button";`;
  const texts = [
    `---\n${ours}\n---\n<p>It's {"ours"}</p>\n`,
    `<template>\n  <p>It's {{ ours }} :)</p>\n</template>\n<script setup>\n${ours}\n</script>\n`,
    `${ours}\n\n# It's \`ours\`\n\n<ButtonGroup />\n`,
  ];
  for (const text of texts) {
    expect(move(text).text).toBe(text.replace("ui/button", "ui/button-group"));
  }
});

test("each import on a line changes", () => {
  const ours = `import { ButtonGroup } from "../components/ui/button";`;
  const newOurs = ours.replace("ui/button", "ui/button-group");
  const mine = `import { useMemo } from "react";`;
  expectMove(`${mine} ${ours}`, `${mine} ${newOurs}`);
  expectMove(`${ours} ${mine} ${ours}`, `${newOurs} ${mine} ${newOurs}`);
  expectMove(`/* Ours */ ${ours}`, `/* Ours */ ${newOurs}`);
  expectMove(
    `${mine} export * from "../components/ui/button";`,
    `${mine} export * from "../components/ui/button";
export * from "../components/ui/button-group";
export * from "../components/ui/utils/button-part";`,
  );
  // The other code does not go to another line than its own.
  const both = `import { Button, ButtonGroup } from "../components/ui/button";`;
  const newButton = `import { Button } from "../components/ui/button";`;
  const newBoth = `${newButton}\n${newOurs}`;
  expectMove(`${both} ${mine}`, `${newBoth} ${mine}`);
  expectMove(`${both} const text = \`\n\`;`, `${newBoth} const text = \`\n\`;`);
  expectMove(
    `${both} /* Ours\nand mine */`,
    `${newButton} /* Ours\nand mine */\n${newOurs}`,
  );
});

test("does not change an import that is not ours or not clear", () => {
  const texts = [
    `import { ButtonGroup } from "@acme/ui/button";`,
    `import { ButtonGroup } from "../lib/button";`,
    `import { ButtonGroup } from "./button";`,
    `import { Button } from "../components/ui/button";`,
    `import { Button as ButtonGroup } from "../components/ui/button";`,
    `import * as ui from "../components/ui/button";
const ButtonGroup = ui.Button;`,
    `import ui from "../components/ui/button";
const ButtonGroup = ui;`,
    `// import { ButtonGroup } from "../components/ui/button";`,
    `/*
import { ButtonGroup } from "../components/ui/button";
*/`,
  ];
  for (const text of texts) {
    expect(move(text)).toEqual({ text, moved: [], unsafe: [] });
  }
});

test("finds the files that a file may need", () => {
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
  // An import that is not clear may need each of them.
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
    `import { Button } from "../components/ui/button";
import { ButtonGroup } from "../components/ui/button-group";${rest}`,
  );
  const star = `export * from "../components/ui/button";${rest}`;
  expect(move(star).text).toBe(
    `export * from "../components/ui/button";
export * from "../components/ui/button-group";
export * from "../components/ui/utils/button-part";${rest}`,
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
  const findImported = createFindImported({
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
    // This alone is not sure, because the other place can have a file too.
    mappings: [
      { name: "@acme/kit/components/*", targets: [null, `${components}/*`] },
    ],
  });
  const ours = { paths: [button], isSure: true };
  expect(findImported(page, "@acme/kit/components/button")).toEqual(ours);
  const find = (path: string, importText: string) =>
    findImported(path, importText).paths;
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

import { describe, expect, test } from "vitest";
import {
  getIds,
  hideCssComments,
  placeFiles,
  placePath,
} from "./place-files.ts";
import type { PlaceFilesParams } from "./place-files.ts";
import type { FileId, FileInfo, Folders, Manifest, Name } from "./protocol.ts";
import { getVersion } from "./test-utils/fixtures.ts";
import type { Version } from "./test-utils/fixtures.ts";

const folders: Folders = {
  examples: "src/components",
  components: "src/components/ui",
  styles: "src/components/ui",
};

function component(...imports: string[]) {
  return ['import * as ak from "@ariakit/react";', ...imports, "", ""].join(
    "\n",
  );
}

/** A small set of files. The examples of the fixtures use them. */
const texts: Record<FileId, string> = {
  "components/button.tsx": `${component('import { control } from "./control.ts";')}export function Button() {}\n`,
  "components/button-group.tsx": "export function ButtonGroup() {}\n",
  "components/control.ts": "export const control = 1;\n",
  "components/dialog.tsx": `${component(
    'import { useDescription } from "./hooks.ts";',
    'import { Button } from "./button.tsx";',
    'import { surface } from "./surface.ts";',
  )}export function Dialog() {}\n`,
  "components/hooks.ts": "export function useDescription() {}\n",
  "components/line.ts": "export const separator = 1;\n",
  "components/separator.tsx": `${component('import { separator } from "./line.ts";')}export function Separator() {}\nexport { separator };\n`,
  "components/surface.ts": "export const surface = 1;\n",
  "styles/dialog.css": "@utility ui-dialog {\n}\n",
};

const clientIds: FileId[] = [
  "components/button.tsx",
  "components/button-group.tsx",
  "components/dialog.tsx",
  "components/hooks.ts",
  "components/separator.tsx",
];

function getInfo(id: FileId, text: string): FileInfo {
  const imports = text.matchAll(/ from "\.\/(.+)"/g);
  const exports = text.matchAll(/^export (?:const|function) (\w+)/gm);
  return {
    imports: Object.fromEntries(
      Array.from(imports, ([, file]) => [`./${file}`, `components/${file}`]),
    ),
    exports: Array.from(exports, ([, name = ""]) => name),
    license: "MIT",
    ...(clientIds.includes(id) && { client: true }),
  };
}

/** A version with these files and the examples of the fixtures. */
function getSmallVersion(version: Version = "2026-12-01"): {
  manifest: Manifest;
  files: Record<FileId, string>;
} {
  const { manifest, files } = getVersion(version);
  const infos = getIds(texts).map(
    (id) => [id, getInfo(id, texts[id] ?? "")] as const,
  );
  return {
    manifest: {
      ...manifest,
      files: { ...manifest.files, ...Object.fromEntries(infos) },
    },
    files: {
      ...files,
      ...texts,
      "utils/highlight.server.ts": "export const highlight = 1;\n",
    },
  };
}

interface PlaceParams extends Partial<PlaceFilesParams> {
  names: Name[];
  version?: Version;
}

/** Places the files of these names, with all that they import. */
function place({ names, version, ...params }: PlaceParams) {
  const { manifest, files } = getSmallVersion(version);
  const ids = new Set(names.flatMap((name) => manifest.items[name]?.own ?? []));
  // A set also visits what the loop adds.
  for (const id of ids) {
    for (const target of Object.values(manifest.files[id]?.imports ?? {})) {
      ids.add(target);
    }
  }
  if (ids.has("components/dialog.tsx")) {
    ids.add("styles/dialog.css");
  }
  return placeFiles({
    manifest,
    files: Object.fromEntries([...ids].map((id) => [id, files[id] ?? ""])),
    folders,
    endings: "remove",
    useClient: false,
    packages: [],
    examples: names.filter((name) => !name.startsWith("ui/")),
    ...params,
  });
}

function getImportLines(text = "") {
  return text
    .split("\n")
    .flatMap((line) => /from "([.@~].*)"/.exec(line)?.[1] ?? []);
}

test("places a component in an empty folder without endings", () => {
  const result = place({ names: ["ui/dialog"] });
  const removeEndings = (id: FileId) =>
    texts[id]?.replace(/"(\.\/[\w.-]+)\.tsx?"/g, '"$1"');
  expect(result).toEqual({
    "src/components/ui/button.tsx": removeEndings("components/button.tsx"),
    "src/components/ui/control.ts": texts["components/control.ts"],
    "src/components/ui/dialog.css": texts["styles/dialog.css"],
    "src/components/ui/dialog.tsx": removeEndings("components/dialog.tsx"),
    "src/components/ui/hooks.ts": texts["components/hooks.ts"],
    "src/components/ui/surface.ts": texts["components/surface.ts"],
  });
  expect(getImportLines(result["src/components/ui/dialog.tsx"])).toEqual([
    "@ariakit/react",
    "./hooks",
    "./button",
    "./surface",
  ]);
});

test.each([
  { endings: "keep", useClient: false },
  { endings: "keep", useClient: true },
  { endings: "remove", useClient: false },
  { endings: "remove", useClient: true },
] as const)("follows the project with %o", ({ endings, useClient }) => {
  const result = place({ names: ["ui/dialog"], endings, useClient });
  const ending = endings === "keep" ? ".ts" : "";
  const directive = '"use client";\n\n';
  const plain = place({ names: ["ui/dialog"], endings });

  expect(getImportLines(result["src/components/ui/dialog.tsx"])).toEqual([
    "@ariakit/react",
    `./hooks${ending}`,
    `./button${ending && ".tsx"}`,
    `./surface${ending}`,
  ]);
  for (const [path, text] of Object.entries(result)) {
    const id: FileId = `components/${path.replace("src/components/ui/", "")}`;
    const hasDirective = useClient && clientIds.includes(id);
    expect(text, path).toBe(`${hasDirective ? directive : ""}${plain[path]}`);
  }
  expect(
    Object.keys(result).filter((path) => result[path]?.startsWith(directive)),
  ).toEqual(
    useClient
      ? [
          "src/components/ui/button.tsx",
          "src/components/ui/dialog.tsx",
          "src/components/ui/hooks.ts",
        ]
      : [],
  );
});

test("an example with one file is a file, and others are a folder", () => {
  const result = place({
    names: ["dialog/side-sheet", "navigation/top-bar", "code-block"],
    useClient: true,
  });
  expect(
    Object.keys(result).filter((path) => !path.includes("components/ui/")),
  ).toEqual([
    "src/components/dialog-side-sheet-example.tsx",
    "src/components/navigation-top-bar-example/index.tsx",
    "src/components/navigation-top-bar-example/router.tsx",
    "src/components/code-block-example/index.tsx",
    "src/components/code-block-example/index.server.ts",
  ]);
  expect(
    getImportLines(result["src/components/dialog-side-sheet-example.tsx"]),
  ).toEqual(["./ui/button", "./ui/dialog", "./ui/separator"]);
  expect(
    getImportLines(
      result["src/components/navigation-top-bar-example/index.tsx"],
    ),
  ).toEqual(["../ui/separator", "./router"]);
  // The server file never runs in the browser.
  const serverFile =
    result["src/components/code-block-example/index.server.ts"];
  expect(serverFile).not.toContain("use client");
  expect(getImportLines(serverFile)).toEqual(["../ui/highlight.server"]);
});

test("two examples each get a copy of the file that they share", () => {
  const result = place({ names: ["navigation", "navigation/top-bar"] });
  const copy = result["src/components/navigation-example/router.tsx"];
  expect(copy).toBeTruthy();
  expect(result["src/components/navigation-top-bar-example/router.tsx"]).toBe(
    copy,
  );
  expect(
    getImportLines(result["src/components/navigation-example/index.tsx"]),
  ).toEqual(["./router"]);
});

test("uses the alias of the project for new imports too", () => {
  const plain = place({ names: ["ui/dialog", "ui/button"] });
  const replace = (path: string) =>
    (plain[path] ?? "").replaceAll('from "./', 'from "@/ui/');
  const existing = {
    "components/dialog.tsx": replace("src/components/ui/dialog.tsx"),
    "components/button.tsx": replace("src/components/ui/button.tsx"),
  };
  const result = place({
    names: ["dialog/side-sheet"],
    version: "2026-12-15",
    existing,
  });
  // The first version has no `button-group.tsx`.
  expect(
    getImportLines(result["src/components/dialog-side-sheet-example.tsx"]),
  ).toEqual([
    "@/ui/button-group",
    "@/ui/button",
    "@/ui/dialog",
    "@/ui/separator",
  ]);
  expect(getImportLines(result["src/components/ui/separator.tsx"])).toEqual([
    "@ariakit/react",
    "@/ui/line",
  ]);
});

test("an alias gets the ending of each file", () => {
  const params: PlaceParams = {
    endings: "keep",
    names: ["dialog/side-sheet"],
  };
  const plain = place(params);
  const replace = (path: string) =>
    (plain[path] ?? "").replaceAll('from "./', 'from "@/ui/');
  const existing = {
    // `control.ts` is the only import here.
    "components/button.tsx": replace("src/components/ui/button.tsx"),
    "components/dialog.tsx": replace("src/components/ui/dialog.tsx"),
  };
  const sideSheet = "src/components/dialog-side-sheet-example.tsx";
  const version = "2026-12-15";
  const result = place({ ...params, version, existing });
  expect(getImportLines(result[sideSheet])).toEqual([
    "@/ui/button-group.tsx",
    "@/ui/button.tsx",
    "@/ui/dialog.tsx",
    "@/ui/separator.tsx",
  ]);
  expect(getImportLines(result["src/components/ui/separator.tsx"])).toEqual([
    "@ariakit/react",
    "@/ui/line.ts",
  ]);
  // The project cannot have these endings any more.
  const removed = place({ ...params, version, existing, endings: "remove" });
  expect(getImportLines(removed[sideSheet])).toEqual([
    "@/ui/button-group",
    "@/ui/button",
    "@/ui/dialog",
    "@/ui/separator",
  ]);
  expect(getImportLines(removed["src/components/ui/dialog.tsx"])).toEqual([
    "@ariakit/react",
    "@/ui/hooks",
    "@/ui/button",
    "@/ui/surface",
  ]);
});

test("keeps other endings than the ones of TypeScript", () => {
  const plain = place({ names: ["ui/dialog"] });
  const dialog = plain["src/components/ui/dialog.tsx"] ?? "";
  const existing = {
    "components/dialog.tsx": dialog
      .replace('"./button"', '"./button.js"')
      .replace("./hooks", "@/lib/hooks.js"),
  };
  const result = place({ names: ["ui/dialog"], existing });
  expect(getImportLines(result["src/components/ui/dialog.tsx"])).toEqual([
    "@ariakit/react",
    "@/lib/hooks.js",
    "./button.js",
    "./surface",
  ]);
});

test.each([
  ["keep", "remove"],
  ["remove", "keep"],
] as const)("follows a project that goes from %s to %s", (from, to) => {
  const names = ["ui/dialog"];
  const plain = place({ names, endings: from });
  const existing = {
    "components/dialog.tsx": plain["src/components/ui/dialog.tsx"] ?? "",
  };
  expect(place({ names, endings: to, existing })).toEqual(
    place({ names, endings: to }),
  );
});

test("learns no import of a package with the name of our file", () => {
  const plain = place({ names: ["ui/dialog"] });
  const dialog = plain["src/components/ui/dialog.tsx"] ?? "";
  const existing = {
    "components/dialog.tsx": dialog
      .replace(/^import .* from "\.\/button";$/m, "")
      .concat(
        'import Button, { type Props as Button2 } from "my-ui/button";\n',
      ),
  };
  const result = place({ names: ["ui/dialog"], existing });
  expect(result).toEqual(plain);
  // The file has our button, and another one with the same name.
  const both = `${dialog}import { Button as Button2 } from "my-ui/button";\n`;
  expect(
    place({
      names: ["ui/dialog"],
      existing: { "components/dialog.tsx": both },
    }),
  ).toEqual(plain);
});

test.each([
  ["@acme/kit", "@acme/kit/button"],
  ["kit", "kit/button"],
])("a component of the package %s stays in its file only", (name, path) => {
  const params: PlaceParams = {
    names: ["ui/dialog"],
    existing: {
      "components/dialog.tsx": `import { Button } from "${path}";\n`,
    },
  };
  const dialog = "src/components/ui/dialog.tsx";
  const plain = place({ names: params.names });
  const text = plain[dialog]?.replace('"./button"', `"${path}"`);
  // Its other imports and all other files are as without it.
  expect(text).not.toBe(plain[dialog]);
  expect(place({ ...params, packages: ["react", name] })).toEqual({
    ...plain,
    [dialog]: text,
  });
  // Without the package, the same text is an alias of the project.
  const result = place({ ...params, packages: ["@acme/other", "@acme"] });
  const alias = path.replace("button", "surface");
  expect(result[dialog]).toContain(`from "${alias}";`);
});

test("our file wins when a file also imports the one of a package", () => {
  const existing = {
    "components/dialog.tsx": `import { Button as KitButton } from "@acme/kit/button";
import { Button } from "@/ui/button";
`,
  };
  const params: PlaceParams = { names: ["ui/dialog"], existing };
  const result = place({ ...params, packages: ["@acme/kit"] });
  const text = result["src/components/ui/dialog.tsx"];
  expect(text).toContain('from "@/ui/button";');
  expect(text).toContain('from "@/ui/surface";');
});

test.each(["keep", "remove"] as const)(
  "the import of a package keeps its ending with the endings %s",
  (endings) => {
    const existing = {
      "components/dialog.tsx":
        'import { Button } from "@acme/kit/button.ts";\n',
    };
    const result = place({
      names: ["ui/dialog"],
      existing,
      endings,
      packages: ["@acme/kit"],
    });
    const text = result["src/components/ui/dialog.tsx"];
    expect(text).toContain('from "@acme/kit/button.ts";');
  },
);

test("counts an alias with both endings as one", () => {
  const params: PlaceParams = {
    endings: "keep",
    names: ["dialog/side-sheet"],
    version: "2026-12-15",
  };
  const plain = place(params);
  const replace = (path: string, ...names: string[]) =>
    names.reduce(
      (text, name) => text.replace(`"./${name}"`, `"@/ui/${name}"`),
      plain[path] ?? "",
    );
  const existing = {
    "components/button.tsx": replace(
      "src/components/ui/button.tsx",
      "control.ts",
    ),
    // `./surface.ts` stays relative here.
    "components/dialog.tsx": replace(
      "src/components/ui/dialog.tsx",
      "hooks.ts",
      "button.tsx",
    ),
  };
  const result = place({ ...params, existing });
  expect(getImportLines(result["src/components/ui/separator.tsx"])).toEqual([
    "@ariakit/react",
    "@/ui/line.ts",
  ]);
});

test("prefers the alias of the file, and else needs a majority", () => {
  const names = ["dialog/side-sheet"];
  const version = "2026-12-15";
  const plain = place({ names, version });
  const read = (name: string) => plain[`src/components/ui/${name}`] ?? "";
  const replace = (name: string, alias: string) =>
    read(name).replaceAll('from "./', `from "${alias}/`);
  const getSeparator = (existing: Record<FileId, string>) => {
    const result = place({ names, version, existing });
    return getImportLines(result["src/components/ui/separator.tsx"])[1];
  };
  const button = { "components/button.tsx": replace("button.tsx", "@/ui") };
  expect(getSeparator(button)).toBe("@/ui/line");
  // One alias, and two relative imports.
  const relative = { "components/dialog.tsx": read("dialog.tsx") };
  expect(getSeparator({ ...button, ...relative })).toBe("./line");

  // The new import of a file follows the other imports of that file.
  const withoutStyles = replace("dialog.tsx", "~/mine").replace(
    /^import .*surface";$/m,
    "",
  );
  const result = place({
    names,
    version,
    existing: {
      "components/dialog.tsx": withoutStyles,
      "components/button.tsx": replace("button.tsx", "@/ui"),
      "components/separator.tsx": replace("separator.tsx", "@/ui"),
    },
  });
  expect(getImportLines(result["src/components/ui/dialog.tsx"])).toEqual([
    "@ariakit/react",
    "~/mine/hooks",
    "~/mine/button",
    "~/mine/surface",
  ]);
});

test("the most used alias wins, and a tie is not enough", () => {
  const names = ["ui/dialog", "ui/separator"];
  const version = "2026-12-15";
  const plain = place({ names, version });
  const replace = (name: string, alias: string) =>
    (plain[`src/components/ui/${name}`] ?? "").replaceAll(
      'from "./',
      `from "${alias}/`,
    );
  const getSeparator = (existing: Record<FileId, string>) => {
    const result = place({ names, version, existing });
    return getImportLines(result["src/components/ui/separator.tsx"])[1];
  };
  // One import in `button.tsx`, and three in `dialog.tsx`.
  expect(
    getSeparator({
      "components/button.tsx": replace("button.tsx", "~/mine"),
      "components/dialog.tsx": replace("dialog.tsx", "@/ui"),
    }),
  ).toBe("@/ui/line");
  expect(
    getSeparator({
      "components/button.tsx": replace("button.tsx", "@/ui"),
      "components/dialog.tsx": 'import { button } from "./button";\n',
    }),
  ).toBe("./line");
});

test.each([
  "import { type Button } from '@/ui/button';",
  "import { Button as Base } from '@/ui/button';",
  "import { Button } from '@/ui/button';\nimport { mine } from '@/ui/button';",
  "import { mine } from '@/ui/button';\nimport { Button } from '@/ui/button';",
])("learns the alias from %j", (code) => {
  const names = ["ui/dialog"];
  const existing = { "components/dialog.tsx": code };
  const result = place({ names, existing });
  expect(getImportLines(result["src/components/ui/dialog.tsx"])).toContain(
    "@/ui/button",
  );
});

describe("with an import path", () => {
  const imports = { components: "@/components/ui" };

  test.each(["remove", "keep"] as const)(
    "our files use it, and endings: %s changes nothing",
    (endings) => {
      const names = ["ui/dialog", "dialog"];
      const result = place({ names, imports, endings });
      expect(getImportLines(result["src/components/ui/dialog.tsx"])).toEqual([
        "@ariakit/react",
        "@/components/ui/hooks",
        "@/components/ui/button",
        "@/components/ui/surface",
      ]);
      expect(
        getImportLines(result["src/components/dialog-example.tsx"]),
      ).toEqual(["@/components/ui/button", "@/components/ui/dialog"]);
      expect(result["src/components/ui/dialog.css"]).toBe(
        place({ names })["src/components/ui/dialog.css"],
      );
    },
  );

  test("the own files of an example stay relative", () => {
    const names = ["navigation/top-bar"];
    const version = "2026-12-15";
    const result = place({ names, version, imports });
    const folder = "src/components/navigation-top-bar-example";
    expect(getImportLines(result[`${folder}/index.tsx`])).toEqual([
      "@/components/ui/separator",
      "./router",
    ]);
  });

  test("a new file follows the import path, and not the other files", () => {
    // The person changed the path in ariakit.json after the first add.
    const old = place({
      names: ["ui/dialog"],
      imports: { components: "~/ui" },
    });
    const path = "src/components/ui/dialog.tsx";
    const existing = { "components/dialog.tsx": old[path] ?? "" };
    const names = ["ui/dialog", "ui/separator", "dialog"];
    for (const packages of [[], ["@acme/ui"]]) {
      const components = packages[0] ?? "@/components/ui";
      const result = place({
        names,
        imports: { components },
        existing,
        packages,
      });
      expect(result[path]).toBe(old[path]);
      expect(
        getImportLines(result["src/components/ui/separator.tsx"]),
      ).toContain(`${components}/line`);
      expect(
        getImportLines(result["src/components/dialog-example.tsx"]),
      ).toEqual([`${components}/button`, `${components}/dialog`]);
    }
  });

  test("a file of the person keeps its own imports", () => {
    const names = ["ui/dialog"];
    const plain = place({ names })["src/components/ui/dialog.tsx"] ?? "";
    const path = "src/components/ui/dialog.tsx";
    for (const text of [
      // Written before the project had an import path.
      plain,
      // Another alias.
      plain.replaceAll('from "./', 'from "@/ui/'),
    ]) {
      const existing = { "components/dialog.tsx": text };
      expect(place({ names, imports, existing })[path]).toBe(text);
    }
    const withEndings = place({ names, imports, endings: "keep" })[path] ?? "";
    const text = withEndings.replace("ui/button", "ui/button.tsx");
    const existing = { "components/dialog.tsx": text };
    const params = { names, imports, existing, endings: "keep" } as const;
    expect(place(params)[path]).toBe(text);
  });
});

test("learns nothing from an example, which belongs to the person", () => {
  const names = ["dialog/side-sheet"];
  const plain = place({ names });
  const path = "src/components/dialog-side-sheet-example.tsx";
  const existing = {
    "examples/dialog/side-sheet.tsx": (plain[path] ?? "").replaceAll(
      'from "./ui/',
      'from "@/mine/',
    ),
  };
  expect(place({ names, existing })).toEqual(plain);
});

test("writes each form of an import", () => {
  const code = (path: string) =>
    [
      `import { separator } from "${path}";`,
      `import {\n  type a,\n  separator as b,\n} from '${path}';`,
      `import {\n  // Before (size = 1), import a.\n  a,\n} from "${path}";`,
      `import "${path}";`,
      `export { separator } from "${path}";`,
      `export * from "${path}";`,
      `const styles = await import("${path}");`,
      // Not an import of ours.
      'import constructor from "constructor";',
      "",
    ].join("\n");
  const result = place({
    names: ["ui/separator"],
    files: { "components/separator.tsx": code("./line.ts") },
    folders: { ...folders, components: "src/ui" },
  });
  expect(result["src/ui/separator.tsx"]).toBe(code("./line"));
});

test("reads a large file without quotes and semicolons", () => {
  const lines = Array.from({ length: 50_000 }, () => "export const a = 1");
  const text = lines.join("\n");
  const code = `import "./line.ts";\n${text}\n`;
  const result = place({
    names: ["ui/separator"],
    files: { "components/separator.tsx": code },
  });
  // This is over the time limit when each line looks for a `from` to the end.
  expect(result["src/components/ui/separator.tsx"]).toContain(text);
});

test("keeps the code that an example shows", () => {
  const id = "components/separator.tsx";
  const shown = 'const code = `\nimport { Todo } from "./todo.ts";\n`;\n';
  const result = place({
    names: ["ui/separator"],
    files: { [id]: `${texts[id]}${shown}` },
  });
  expect(result["src/components/ui/separator.tsx"]).toContain(shown);
});

test("refuses files that cannot be placed", () => {
  const { manifest } = getSmallVersion();
  // Two files that differ only in the case, for some file systems the same.
  expect(() =>
    place({
      names: ["ui/dialog"],
      manifest: {
        ...manifest,
        files: {
          ...manifest.files,
          "utils/Dialog.ts": { imports: {}, exports: [], license: "MIT" },
        },
      },
      files: {
        "components/dialog.tsx": texts["components/dialog.tsx"] ?? "",
        "utils/Dialog.ts": "",
      },
    }),
  ).toThrow("components/dialog.tsx and utils/Dialog.ts have the same path");
  expect(() =>
    place({ names: ["ui/dialog"], examples: ["ui/dialog"] }),
  ).toThrow("ui/dialog is not an example");
  // A valid name that each object has.
  expect(() =>
    place({ names: ["ui/dialog"], examples: ["constructor"] }),
  ).toThrow("constructor is not an example");
  expect(() =>
    placePath({
      id: "examples/dialog.tsx",
      manifest,
      folders,
      example: "constructor",
    }),
  ).toThrow("No example has the file examples/dialog.tsx");
  expect(() => place({ names: ["dialog"], examples: [] })).toThrow(
    "No example was asked for that has the file examples/dialog.tsx",
  );
  expect(() =>
    place({
      names: ["ui/separator"],
      files: { "components/separator.tsx": "export {};" },
    }),
  ).toThrow("components/separator.tsx does not import ./line.ts");
  expect(() =>
    place({ names: [], files: { "components/unknown.tsx": "" } }),
  ).toThrow("The manifest does not have components/unknown.tsx");
  expect(() => place({ names: ["dialog"], files: {} })).toThrow(
    "The text of examples/dialog.tsx is missing",
  );
});

test.each([
  "../other",
  "src/../../other",
  "..\\other",
  "C:/other",
  "c:\\other",
])("refuses the folder %j", (components) => {
  expect(() =>
    place({ names: ["ui/dialog"], folders: { ...folders, components } }),
  ).toThrow("The path leaves the project");
});

test("an address can have the start of a comment", () => {
  const css = String.raw`a { background: url(/a/*.png) url(\(/*.png) url("/*"); }`;
  expect(hideCssComments(css)).toBe(css);
});

test.each(["\n", "\r\n"])("a string can end after a line with %j", (eol) => {
  const comment = "/* mine */";
  const hidden = " ".repeat(comment.length);
  const getCss = (end: string) =>
    [
      `a { content: "/* \\`,
      `/* "; } ${end}`,
      `a { content: '/* \\`,
      `/* '; } ${end}`,
      // These strings have no end, so they end with the line.
      `a { content: "/* }`,
      `a { content: '/* }`,
      end,
    ].join(eol);
  expect(hideCssComments(getCss(comment))).toBe(getCss(hidden));
});

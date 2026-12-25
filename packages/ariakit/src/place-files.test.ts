import { describe, expect, test } from "vitest";
import {
  hideCssComments,
  placeFiles,
  placeIndexCss,
  placePath,
} from "./place-files.ts";
import type { PlaceFilesParams } from "./place-files.ts";
import type { FileId, Folders, Name } from "./protocol.ts";
import { getFiles, getVersion } from "./test-utils/fixtures.ts";
import type { Version } from "./test-utils/fixtures.ts";

const folders: Folders = {
  examples: "src/components",
  components: "src/components/ui",
  styles: "src/components/ui",
  utils: "src/components/ui/utils",
};

interface PlaceParams extends Partial<PlaceFilesParams> {
  names: Name[];
  version?: Version;
}

/** Places the files that the server sends for these names. */
function place({ names, version = "2026-12-01", ...params }: PlaceParams) {
  const { manifest } = getVersion(version);
  const items = names.map((name) => manifest.items[name]);
  const ids = new Set(items.flatMap((item) => item?.files ?? []));
  for (const id of [...ids]) {
    for (const style of manifest.files[id]?.styles ?? []) {
      ids.add(style);
    }
  }
  return placeFiles({
    manifest,
    files: getFiles(version, ids),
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
  const { files } = getVersion("2026-12-01");
  const removeEndings = (id: FileId) =>
    files[id]
      ?.replace('"../utils/use-description.ts"', '"./utils/use-description"')
      .replace(/"(\.\/[\w.-]+)\.tsx?"/g, '"$1"');
  expect(result).toEqual({
    "src/components/ui/button.css": files["styles/button.css"],
    "src/components/ui/button.styles.ts": files["components/button.styles.ts"],
    "src/components/ui/button.tsx": removeEndings("components/button.tsx"),
    "src/components/ui/dialog.css": files["styles/dialog.css"],
    "src/components/ui/dialog.styles.ts": files["components/dialog.styles.ts"],
    "src/components/ui/dialog.tsx": removeEndings("components/dialog.tsx"),
    "src/components/ui/edge.ts": files["components/edge.ts"],
    "src/components/ui/ui.css": files["styles/ui.css"],
    "src/components/ui/utils/use-description.ts":
      files["utils/use-description.ts"],
  });
  expect(getImportLines(result["src/components/ui/dialog.tsx"])).toEqual([
    "@ariakit/react",
    "./utils/use-description",
    "./button",
    "./dialog.styles",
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
  const { files, manifest } = getVersion("2026-12-01");
  const plain = place({ names: ["ui/dialog"], endings });

  expect(getImportLines(result["src/components/ui/dialog.tsx"])).toEqual([
    "@ariakit/react",
    `./utils/use-description${ending}`,
    `./button${ending && ".tsx"}`,
    `./dialog.styles${ending}`,
  ]);
  for (const [path, text] of Object.entries(result)) {
    const rest = path.replace("src/components/ui/", "");
    const id = (["components", "utils", "styles"] as const)
      .map((kind): FileId => `${kind}/${rest.replace("utils/", "")}`)
      .find((id) => files[id]);
    const hasDirective = useClient && !!id && !!manifest.files[id]?.client;
    expect(text, path).toBe(`${hasDirective ? directive : ""}${plain[path]}`);
  }
  expect(
    Object.keys(result).filter((path) => result[path]?.startsWith(directive)),
  ).toEqual(
    useClient
      ? [
          "src/components/ui/button.tsx",
          "src/components/ui/dialog.tsx",
          "src/components/ui/utils/use-description.ts",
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
  ).toEqual(["../ui/separator.styles", "./router"]);
  // The server file never runs in the browser.
  const serverFile =
    result["src/components/code-block-example/index.server.ts"];
  expect(serverFile).not.toContain("use client");
  expect(getImportLines(serverFile)).toEqual(["../ui/utils/highlight.server"]);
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

test("keeps an alias that the person wrote for one kind of file", () => {
  const plain = place({ names: ["dialog/side-sheet"] });
  const dialog = plain["src/components/ui/dialog.tsx"] ?? "";
  const existing = {
    "components/dialog.tsx": dialog.replace(
      "./utils/use-description",
      "@/lib/use-description",
    ),
  };
  const result = place({ names: ["dialog/side-sheet"], existing });
  expect(getImportLines(result["src/components/ui/dialog.tsx"])).toEqual([
    "@ariakit/react",
    "@/lib/use-description",
    "./button",
    "./dialog.styles",
  ]);
  // Nothing says that components have an alias.
  expect(
    getImportLines(result["src/components/dialog-side-sheet-example.tsx"]),
  ).toEqual(["./ui/button", "./ui/dialog", "./ui/separator"]);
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
    "@/ui/separator.styles",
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
    // `button.styles.ts` is the only import here.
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
    "@/ui/separator.styles.ts",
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
    "@/ui/utils/use-description",
    "@/ui/button",
    "@/ui/dialog.styles",
  ]);
});

test("keeps other endings than the ones of TypeScript", () => {
  const plain = place({ names: ["ui/dialog"] });
  const dialog = plain["src/components/ui/dialog.tsx"] ?? "";
  const existing = {
    "components/dialog.tsx": dialog
      .replace('"./button"', '"./button.js"')
      .replace("./utils/use-description", "@/lib/use-description.js"),
  };
  const result = place({ names: ["ui/dialog"], existing });
  expect(getImportLines(result["src/components/ui/dialog.tsx"])).toEqual([
    "@ariakit/react",
    "@/lib/use-description.js",
    "./button.js",
    "./dialog.styles",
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
  const alias = path.replace("button", "dialog.styles");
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
  expect(text).toContain('from "@/ui/dialog.styles";');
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
  const replace = (path: string, name: string) =>
    (plain[path] ?? "").replace(`"./${name}"`, `"@/ui/${name}"`);
  const existing = {
    "components/button.tsx": replace(
      "src/components/ui/button.tsx",
      "button.styles.ts",
    ),
    // `./dialog.styles.ts` stays relative here.
    "components/dialog.tsx": replace(
      "src/components/ui/dialog.tsx",
      "button.tsx",
    ),
  };
  const result = place({ ...params, existing });
  expect(getImportLines(result["src/components/ui/separator.tsx"])).toEqual([
    "@ariakit/react",
    "@/ui/separator.styles.ts",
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
  expect(getSeparator(button)).toBe("@/ui/separator.styles");
  // One alias, and two relative imports.
  const relative = { "components/dialog.tsx": read("dialog.tsx") };
  expect(getSeparator({ ...button, ...relative })).toBe("./separator.styles");

  // The new import of a file follows the other imports of that file.
  const withoutStyles = replace("dialog.tsx", "~/mine").replace(
    /^import .*dialog\.styles";$/m,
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
    "~/mine/utils/use-description",
    "~/mine/button",
    "~/mine/dialog.styles",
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
  ).toBe("@/ui/separator.styles");
  expect(
    getSeparator({
      "components/button.tsx": replace("button.tsx", "@/ui"),
      "components/dialog.tsx": 'import { button } from "./button";\n',
    }),
  ).toBe("./separator.styles");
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

test.each([
  { alias: "./", expected: "./use-description" },
  { alias: "@/ui/", expected: "@/ui/use-description" },
])("follows a file to another folder with $alias", ({ alias, expected }) => {
  const names = ["ui/dialog"];
  const version = "2026-12-15";
  const { manifest, files } = getVersion(version);
  const oldId = "utils/use-description.ts";
  const id = "components/use-description.ts";
  const info = manifest.files[oldId];
  const dialogInfo = manifest.files["components/dialog.tsx"];
  const dialog = files["components/dialog.tsx"] ?? "";
  if (!info || !dialogInfo) throw new Error("The version has other files");
  const { "../utils/use-description.ts": _, ...imports } = dialogInfo.imports;
  const plain = place({ names, version });
  const result = place({
    names,
    manifest: {
      ...manifest,
      files: {
        ...manifest.files,
        [id]: info,
        "components/dialog.tsx": {
          ...dialogInfo,
          imports: { ...imports, "./use-description.ts": id },
        },
      },
    },
    files: {
      "components/dialog.tsx": dialog.replace("../utils/", "./"),
      [id]: files[oldId] ?? "",
    },
    existing: {
      "components/dialog.tsx": (
        plain["src/components/ui/dialog.tsx"] ?? ""
      ).replaceAll('from "./', `from "${alias}`),
      [oldId]: files[oldId] ?? "",
    },
  });
  expect(getImportLines(result["src/components/ui/dialog.tsx"])).toContain(
    expected,
  );
});

describe("with an import path", () => {
  const imports = {
    components: "@/components/ui",
    utils: "@/components/ui/utils",
  };

  test.each(["remove", "keep"] as const)(
    "our files use it, and endings: %s changes nothing",
    (endings) => {
      const names = ["ui/dialog", "dialog"];
      const result = place({ names, imports, endings });
      expect(getImportLines(result["src/components/ui/dialog.tsx"])).toEqual([
        "@ariakit/react",
        "@/components/ui/utils/use-description",
        "@/components/ui/button",
        "@/components/ui/dialog.styles",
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
      "@/components/ui/separator.styles",
      "./router",
    ]);
  });

  test("a kind without a path stays relative", () => {
    const names = ["ui/dialog"];
    const { components } = imports;
    const result = place({ names, imports: { components } });
    expect(getImportLines(result["src/components/ui/dialog.tsx"])).toEqual([
      "@ariakit/react",
      "./utils/use-description",
      "@/components/ui/button",
      "@/components/ui/dialog.styles",
    ]);
  });

  test("a new file follows the import path, and not the other files", () => {
    // The person changed the path in ariakit.json after the first add.
    const old = place({
      names: ["ui/dialog"],
      imports: { components: "~/ui", utils: "~/ui/utils" },
    });
    const path = "src/components/ui/dialog.tsx";
    const existing = { "components/dialog.tsx": old[path] ?? "" };
    const names = ["ui/dialog", "ui/separator", "dialog"];
    for (const packages of [[], ["@acme/ui"]]) {
      const components = packages[0] ?? "@/components/ui";
      const result = place({
        names,
        imports: { components, utils: `${components}/utils` },
        existing,
        packages,
      });
      expect(result[path]).toBe(old[path]);
      expect(
        getImportLines(result["src/components/ui/separator.tsx"]),
      ).toContain(`${components}/separator.styles`);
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
  const { manifest } = getVersion("2026-12-01");
  const info = manifest.files["components/separator.tsx"];
  if (!info) throw new Error("There is no separator.tsx");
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
    files: { "components/separator.tsx": code("./separator.styles.ts") },
    folders: { ...folders, components: "src/ui" },
  });
  expect(result["src/ui/separator.tsx"]).toBe(code("./separator.styles"));
});

test("reads a large file without quotes and semicolons", () => {
  const lines = Array.from({ length: 50_000 }, () => "export const a = 1");
  const text = lines.join("\n");
  const code = `import "./separator.styles.ts";\n${text}\n`;
  const result = place({
    names: ["ui/separator"],
    files: { "components/separator.tsx": code },
  });
  // This is over the time limit when each line looks for a `from` to the end.
  expect(result["src/components/ui/separator.tsx"]).toContain(text);
});

test("keeps the code that an example shows", () => {
  const { files } = getVersion("2026-12-01");
  const id = "components/separator.tsx";
  const shown = 'const code = `\nimport { Todo } from "./todo.ts";\n`;\n';
  const result = place({
    names: ["ui/separator"],
    files: { [id]: `${files[id]}${shown}` },
  });
  expect(result["src/components/ui/separator.tsx"]).toContain(shown);
});

test("refuses files that cannot be placed", () => {
  const { manifest } = getVersion("2026-12-01");
  // Two files that differ only in the case, for some file systems the same.
  expect(() =>
    place({
      names: ["ui/dialog"],
      folders: { ...folders, components: "src/ui", utils: "src/UI" },
      manifest: {
        ...manifest,
        files: {
          ...manifest.files,
          "utils/dialog.ts": {
            hash: "",
            imports: {},
            exports: [],
            license: "MIT",
          },
        },
      },
      files: {
        ...getFiles("2026-12-01", ["components/dialog.tsx"]),
        "utils/dialog.ts": "",
      },
    }),
  ).toThrow("components/dialog.tsx and utils/dialog.ts have the same path");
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
  ).toThrow("components/separator.tsx does not import ./separator.styles.ts");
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

test("writes a new index.css in the order of the styles", () => {
  const { manifest } = getVersion("2026-12-01");
  const text = placeIndexCss({
    manifest,
    files: ["styles/dialog.css", "styles/ui.css"],
    folders,
  });
  expect(text).toMatchInlineSnapshot(`
    "@import "./ui.css";
    @import "./dialog.css";

    @source "../../components";
    @source "../ui";
    @source "./utils";
    "
  `);
});

test("adds to index.css, and keeps the lines of the person", () => {
  const { manifest } = getVersion("2026-12-01");
  const existing = [
    '@import "./ui.css";',
    "/* My own dialog */",
    '@import "./dialog.css";',
    '@import "./mine.css";',
    '@source "../../components";',
    "",
    ".mine {",
    "  color: red;",
    "}",
    "",
  ].join("\n");
  const params = {
    manifest,
    folders,
    files: ["styles/button.css"] as FileId[],
  };
  const text = placeIndexCss({ ...params, existing });
  expect(text).toMatchInlineSnapshot(`
    "@import "./ui.css";
    @import "./button.css";
    /* My own dialog */
    @import "./dialog.css";
    @import "./mine.css";
    @source "../../components";
    @source "../ui";
    @source "./utils";

    .mine {
      color: red;
    }
    "
  `);
  // Nothing is left to add, and the line endings stay.
  expect(placeIndexCss({ ...params, existing: text })).toBe(text);
  const windows = existing.replaceAll("\n", "\r\n");
  expect(placeIndexCss({ ...params, existing: windows })).toBe(
    text.replaceAll("\n", "\r\n"),
  );
  expect(
    placeIndexCss({
      ...params,
      existing: text,
      removed: ["styles/dialog.css"],
    }),
  ).toBe(text.replace('@import "./dialog.css";\n', ""));
});

/** Adds these files to a text of the person, without the `@source` lines. */
function placeStyles(
  existing: string[],
  files: FileId[],
  removed: FileId[] = [],
) {
  const { manifest } = getVersion("2026-12-01");
  const text = placeIndexCss({
    manifest,
    files,
    folders,
    removed,
    existing: existing.join("\n"),
  });
  return text.split("\n").filter((line) => line && !line.startsWith("@source"));
}

test("puts a file before the ones that need it", () => {
  expect(
    placeStyles(
      ['@import "./mine.css";', '@import "./dialog.css";', ".mine {}"],
      ["styles/ui.css", "styles/button.css"],
    ),
  ).toEqual([
    '@import "./mine.css";',
    '@import "./ui.css";',
    '@import "./button.css";',
    '@import "./dialog.css";',
    ".mine {}",
  ]);
});

test("puts the first file after what has to come before it", () => {
  expect(
    placeStyles(
      ['@import "./mine.css";', '@import "./more.css";', ".mine {}"],
      ["styles/ui.css"],
    ),
  ).toEqual([
    '@import "./mine.css";',
    '@import "./more.css";',
    '@import "./ui.css";',
    ".mine {}",
  ]);
  expect(
    placeStyles(
      [
        '@charset "utf-8";',
        "/* My layers */",
        "@layer base,",
        "  mine;",
        "@layer more;",
        "@layer mine {",
        "}",
        "@layer late;",
      ],
      ["styles/ui.css"],
    ),
  ).toEqual([
    '@charset "utf-8";',
    "/* My layers */",
    "@layer base,",
    "  mine;",
    "@layer more;",
    '@import "./ui.css";',
    "@layer mine {",
    "}",
    "@layer late;",
  ]);
});

test("reads imports on more lines, in comments, and twice", () => {
  const existing = [
    "/*",
    '@import "./button.css";',
    "*/",
    '@import "./ui.css"',
    "  layer(mine);",
    '@import "./dialog.css"',
    "  layer(mine);",
    '@import url("./dialog.css");',
    "",
    "@import",
    '  "./dialog.css";',
  ];
  expect(
    placeStyles(existing, ["styles/button.css"], ["styles/dialog.css"]),
  ).toEqual([
    "/*",
    '@import "./button.css";',
    "*/",
    '@import "./ui.css"',
    "  layer(mine);",
    '@import "./button.css";',
  ]);
});

test.each([
  '@import "./ui.css"; /* the base,',
  "@layer base; /* my own,",
  '@source "./utils"; /* the base,',
])("puts no line into the comment after the class %s", (line) => {
  const { manifest } = getVersion("2026-12-01");
  const files: FileId[] = ["styles/ui.css", "styles/button.css"];
  const comment = `${line}\n   keep it first */`;
  const params = { manifest, folders, files };
  const text = placeIndexCss({
    ...params,
    existing: `${comment}\n.mine {}\n`,
  });
  expect(text).toContain(`${comment}\n`);
  expect(text).toContain('\n@import "./button.css";\n');
  expect(text).toContain('\n@source "../ui";\n');
  expect(text).toMatch(/\n\.mine \{\}\n/);
  expect(placeIndexCss({ ...params, existing: text })).toBe(text);
});

test("reads a source path on the next line", () => {
  const { manifest } = getVersion("2026-12-01");
  const params = { manifest, folders, files: [] };
  const text = placeIndexCss(params);
  const existing = text.replaceAll('@source "', '@source\n  "');
  expect(existing).not.toBe(text);
  expect(placeIndexCss({ ...params, existing })).toBe(existing);
});

test("reads a file that starts with a byte order mark", () => {
  const mark = "\uFEFF";
  const files: FileId[] = ["styles/ui.css"];
  const [first, ...rest] = placeStyles(
    [`${mark}@import "tailwindcss";`],
    files,
  );
  expect(first).toBe(`${mark}@import "tailwindcss";`);
  expect(rest).toEqual(['@import "./ui.css";']);
  const own = [`${mark}@import "./ui.css";`];
  expect(placeStyles(own, files)).toEqual(own);
  expect(placeStyles(own, [], files)).toEqual([mark]);
  // The mark is only valid at the start.
  expect(placeStyles([`${mark}@import "./dialog.css";`], files)).toEqual([
    `${mark}@import "./ui.css";`,
    '@import "./dialog.css";',
  ]);
});

test("reads a large file without semicolons", () => {
  const lines = Array.from({ length: 40_000 }, () => ".empty {}");
  const files: FileId[] = ["styles/ui.css"];
  // This is over the time limit when each line looks for its end.
  expect(placeStyles(lines, files)).toEqual(['@import "./ui.css";', ...lines]);
});

test.each([
  [`"`, `\\"`],
  [`'`, `\\'`],
  ["", "url("],
])("reads a long line with %s and many %s", (start, text) => {
  const line = `.empty { content: ${start}${text.repeat(200_000)}`;
  const files: FileId[] = ["styles/ui.css"];
  // This is over the time limit when each one looks for its end.
  expect(placeStyles([line], files)).toEqual(['@import "./ui.css";', line]);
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

test.each([
  String.raw`.it\'s { a: b }`,
  String.raw`.after\:content-\[\'\'\]:after { content: ''; }`,
  String.raw`.after\:content-\[\"\"\]:after { content: ""; }`,
])("puts no line into the comment after the class %s", (code) => {
  const lines = [`${code} /* Not now:`, '@import "./ui.css";', "*/"];
  expect(placeStyles(lines, ["styles/ui.css"])).toEqual([
    '@import "./ui.css";',
    ...lines,
  ]);
});

test("keeps the comment before an import in one piece", () => {
  expect(
    placeStyles(
      ["/* For the", '   buttons */ @import "./button.css";', ".mine {}"],
      ["styles/ui.css"],
    ),
  ).toEqual([
    '@import "./ui.css";',
    "/* For the",
    '   buttons */ @import "./button.css";',
    ".mine {}",
  ]);
  expect(
    placeStyles(
      ['@import "./dialog.css"; /* For', "   later */", ".mine {}"],
      [],
      ["styles/dialog.css"],
    ),
  ).toEqual([".mine {}"]);
});

// The `/*` in these starts no comment.
test.each([
  '@source "../../../emails/*.tsx";',
  "@source '../../../emails/*.tsx';",
  '@import url("https://example.com/*");',
  "@import url(https://example.com/*);",
  '@source "../a\\"/*.tsx";',
])("reads the lines after %s", (line) => {
  const { manifest } = getVersion("2026-12-01");
  const files: FileId[] = ["styles/ui.css", "styles/button.css"];
  const existing = [
    line,
    '@import "./ui.css";',
    '@import "./button.css";',
    '@source "../../components";',
    '@source "../ui";',
    '@source "./utils";',
    "/* Mine */",
    ".mine {}",
    "",
  ].join("\n");
  const params = { manifest, folders, existing };
  expect(placeIndexCss({ ...params, files })).toBe(existing);
  expect(
    placeIndexCss({ ...params, files: [], removed: ["styles/button.css"] }),
  ).toBe(existing.replace('@import "./button.css";\n', ""));
});

test("refuses a style without a place in the order", () => {
  expect(() => placeStyles([], ["styles/unknown.css"])).toThrow(
    "styles/unknown.css is not in the order of the styles",
  );
});

import { describe, expect, test } from "vitest";
import type { Formatter } from "./format.ts";
import type {
  Conflict,
  FileId,
  FileInfo,
  Manifest,
  ProjectConfig,
} from "./protocol.ts";
import { createFolder } from "./test-utils/project.ts";
import { updateFiles } from "./update-files.ts";
import type { UpdateFilesParams, Version } from "./update-files.ts";

type Files = Record<FileId, string>;

/**
 * Creates a version, with the imports and the exports of these texts. A file
 * with `className="edge"` needs `styles/edge.css`.
 */
function createVersion(version: string, files: Files): Version {
  // The keys of a record are strings for TypeScript.
  const ids = Object.keys(files) as FileId[];
  const infos: Record<FileId, FileInfo> = {};
  for (const id of ids) {
    const text = files[id] ?? "";
    const imports: FileInfo["imports"] = {};
    for (const [, path = ""] of text.matchAll(/from "(\.[^"]+)"/g)) {
      const name = path.slice(path.lastIndexOf("/"));
      const target = ids.find((other) => other.endsWith(name));
      if (!target) throw new Error(`${version} has no ${path}`);
      imports[path] = target;
    }
    const styles = ids.filter((other) => {
      const [, name] = /^styles\/(\w+)\.css$/.exec(other) ?? [];
      return name && text.includes(`className="${name}"`);
    });
    const names = text.matchAll(/export (?:const|function) (\w+)/g);
    infos[id] = {
      hash: "",
      license: "MIT",
      imports,
      styles,
      exports: [...names].map(([, name = ""]) => name),
    };
  }
  return {
    version,
    files,
    manifest: {
      format: 1,
      version,
      commit: "",
      groups: {},
      items: {},
      files: infos,
      styleOrder: [],
      packages: {},
      requires: {},
      gone: [],
    },
  };
}

const folders: ProjectConfig["folders"] = {
  examples: "src/examples",
  components: "src/ui",
  styles: "src/ui",
  utils: "src/ui/utils",
};

function getPath(id: string) {
  return id
    .replace(/^utils/, "src/ui/utils")
    .replace(/^(?:components|styles)/, "src/ui");
}

const settings = { folders, endings: "keep", useClient: false } as const;

/** Creates the config of a project that has these files in the version 1. */
function createConfig(files: Files): ProjectConfig {
  return {
    format: 1,
    version: "1",
    css: "src/index.css",
    earlier: [],
    files: Object.keys(files) as FileId[],
    ...settings,
  };
}

interface RunUpdateParams extends Partial<
  Pick<
    UpdateFilesParams,
    "client" | "formatters" | "packages" | "sides" | "getSide"
  >
> {
  config: ProjectConfig;
  /** All code of the project. */
  texts: Record<string, string>;
  /** Our files in the version 1, 2, and so on. The last one is the newest. */
  versions: Files[];
  /** What the newest version says about the names that are gone. */
  gone?: Manifest["gone"];
  /** The files that need Ariakit Plus in the newest version. */
  locked?: FileId[];
}

/** Returns the plan, and the project after it. */
async function runUpdate({
  client = "cli",
  config,
  texts: before,
  versions: allFiles,
  formatters = [],
  packages = [],
  sides = { mine: [], new: [] },
  getSide,
  gone = [],
  locked = [],
}: RunUpdateParams) {
  using folder = createFolder();
  for (const [path, text] of Object.entries(before)) {
    folder.write(path, text);
  }
  const versions = allFiles.map((files, index) =>
    createVersion(`${index + 1}`, files),
  );
  const current = versions.find(({ version }) => version === config.version);
  const next = versions.at(-1);
  if (!current || !next) throw new Error(`No version ${config.version}`);
  next.manifest.gone = gone;
  next.files = { ...next.files };
  for (const id of locked) {
    const info = next.manifest.files[id];
    if (!info) throw new Error(`The new version has no ${id}`);
    info.license = "Ariakit Plus";
    // The server does not send its text to a person without Ariakit Plus.
    delete next.files[id];
  }
  const result = await updateFiles({
    client,
    project: folder.path,
    config,
    settings: { ...settings, folders: config.folders },
    packages,
    current,
    next,
    getEarlier: async () =>
      versions
        .filter(({ version }) => config.earlier.includes(version))
        .slice(-10),
    getVersion: async (name) =>
      versions.find(({ version }) => version === name),
    formatters,
    sides,
    getSide,
  });
  if (!result.ok) throw new Error(result.message);
  const plan = result.value;
  const texts = { ...before };
  for (const { path } of plan.remove) {
    delete texts[path];
  }
  for (const { path, text } of plan.write) {
    texts[path] = text;
  }
  const { version } = next;
  const earlier =
    version === config.version
      ? config.earlier
      : [...config.earlier, config.version];
  const { files, mine, pinned } = plan;
  return {
    ...plan,
    conflicts: plan.conflicts.filter(({ side }) => !side),
    solved: plan.conflicts.filter(({ side }) => side),
    texts,
    config: { ...config, version, earlier, files, mine, pinned },
  };
}

interface UpdateParams extends Pick<
  RunUpdateParams,
  "client" | "formatters" | "packages" | "sides" | "getSide" | "gone" | "locked"
> {
  /** Our files in the first and in the second version. */
  old: Files;
  next: Files;
  /** What the project has at these paths, in place of our files. */
  project?: Record<string, string>;
}

/** Brings a project from the first to the second version. */
function update({ old, next, project, ...options }: UpdateParams) {
  const texts: Record<string, string> = {};
  for (const [id, text] of Object.entries(old)) {
    texts[getPath(id)] = text;
  }
  Object.assign(texts, project);
  const versions = [old, next];
  return runUpdate({ config: createConfig(old), texts, versions, ...options });
}

const numberText = `export const size = 1;

// The space around it.

export const space = 2;
`;

const secondText = numberText.replace(
  "size = 1;",
  "size = 2;\nexport const half = 1;",
);

const app = `import { size } from "./ui/utils/number";\n`;

test("the edits of a file go with it when it has another name", async () => {
  const old: Files = {
    "components/text.tsx": `import { size } from "../utils/number.ts";\n`,
    "utils/number.ts": numberText,
  };
  const next: Files = {
    "components/text.tsx": `import { size } from "../utils/number-parts.ts";\n`,
    "utils/number-parts.ts": numberText.replace("space = 2", "space = 3"),
  };
  const nextTexts = {
    "src/app.tsx": app.replace("number", "number-parts"),
    // The project has `utils` in the folder of the components.
    "src/ui/text.tsx": `import { size } from "./utils/number-parts.ts";\n`,
    "src/ui/utils/number-parts.ts": next["utils/number-parts.ts"],
  };
  const project = {
    "src/app.tsx": app,
    "src/ui/text.tsx": `import { size } from "./utils/number.ts";\n`,
  };
  const files = ["components/text.tsx", "utils/number-parts.ts"];
  const unedited = await update({ old, next, project });
  expect(unedited.texts).toEqual(nextTexts);
  expect(unedited).toMatchObject({ files, kept: [], conflicts: [] });
  // The new name can still be an edit of the import, such as in a new file.
  expect(unedited.notes.map(({ code, path }) => [code, path])).toEqual([
    ["MOVED", "src/app.tsx"],
  ]);

  const edit = (text = "") => text.replace("size = 1", "size = 10");
  const edited = await update({
    old,
    next,
    project: { ...project, "src/ui/utils/number.ts": edit(numberText) },
  });
  const path = "src/ui/utils/number-parts.ts";
  expect(edited.texts).toEqual({ ...nextTexts, [path]: edit(nextTexts[path]) });
  expect(edited).toMatchObject({ files, kept: [path], conflicts: [] });

  // The conflict is in the file that the project has.
  const text = numberText.replace("space = 2", "space = 4");
  const { conflicts } = await update({
    old,
    next,
    project: { ...project, "src/ui/utils/number.ts": text },
  });
  const mine = "export const space = 4;";
  expect(conflicts).toEqual([
    {
      path: "src/ui/utils/number.ts",
      kind: "lines",
      parts: [{ line: 5, mine, new: "export const space = 3;" }],
    },
  ]);
});

test("a file with another name does not replace one of the person", async () => {
  const params: UpdateParams = {
    old: { "utils/number.ts": numberText },
    next: { "utils/number-parts.ts": numberText },
  };
  const edited = numberText.replace("size = 1", "size = 10");
  const path = "src/ui/utils/number.ts";
  const newPath = "src/ui/utils/number-parts.ts";
  for (const other of [newPath, newPath.replace(".ts", ".js")]) {
    const project = { [path]: edited, [other]: "export const parts = 1;\n" };
    expect((await update({ ...params, project })).inWay).toEqual([other]);
  }
  // Our own new text is not in the way, such as after a Git merge.
  const project = { [path]: edited, [newPath]: numberText };
  const { inWay, texts } = await update({ ...params, project });
  expect(inWay).toEqual([]);
  expect(texts).toEqual({ [newPath]: edited });
});

test("a file can get another ending", async () => {
  const path = "src/ui/utils/number.ts";
  const edited = numberText.replace("size = 1", "size = 10");
  for (const text of [numberText, edited]) {
    const result = await update({
      old: { "utils/number.ts": numberText },
      next: { "utils/number.tsx": numberText },
      project: { [path]: text, "src/app.tsx": app },
    });
    // The old file goes away, so it is not in the way of the new one.
    expect(result).toMatchObject({ inWay: [], conflicts: [], notes: [] });
    expect(result.texts).toEqual({ [`${path}x`]: text, "src/app.tsx": app });
  }
});

test("an import that means the file with another ending stays", async () => {
  const old: Files = { "utils/number.ts": numberText };
  const [size = "", space = ""] = numberText.split(
    "\n\n// The space around it.\n\n",
  );
  const all = `export * from "./ui/utils/number";\n`;
  const lazy = `const load = () => import("./ui/utils/number");\n`;
  const project = { "src/index.ts": all, "src/lazy.ts": lazy };
  const same = await update({
    old,
    next: { "utils/number.tsx": numberText },
    project,
  });
  const path = "src/ui/utils/number.tsx";
  expect(same.texts).toEqual({ ...project, [path]: numberText });

  // The new file can have only a part of the names.
  const sizeText = `${size}\n`;
  for (const [name, text] of Object.entries(project)) {
    const part = await update({
      old,
      next: { "utils/number.tsx": sizeText },
      project: { [name]: text },
    });
    expect(part.texts).toEqual({ [name]: text, [path]: sizeText });
  }

  const split = await update({
    old,
    next: { "utils/number.tsx": sizeText, "utils/space.ts": space },
    project,
  });
  expect(split.texts).toEqual({
    "src/index.ts": `${all}export * from "./ui/utils/space";\n`,
    "src/lazy.ts": lazy,
    [path]: sizeText,
    "src/ui/utils/space.ts": space,
  });
});

test.each<{ name: string; next: Files; to?: FileId[] }>([
  {
    name: "two new files",
    next: {
      "utils/size.ts": "export const size = 1;\n",
      "utils/space.ts": "export const space = 2;\n",
    },
    to: ["utils/size.ts", "utils/space.ts"],
  },
  {
    name: "a file that the project has",
    next: { "utils/other.ts": `export const other = 0;\n${numberText}` },
    to: ["utils/other.ts"],
  },
  {
    name: "a new file, but not all of them",
    next: { "utils/size.ts": "export const size = 1;\n" },
    to: ["utils/size.ts"],
  },
  { name: "no file", next: {} },
])(
  "an edited file is a conflict when its names are in $name",
  async ({ next, to }) => {
    const other: Files = { "utils/other.ts": "export const other = 0;\n" };
    const path = "src/ui/utils/number.ts";
    const { conflicts, texts } = await update({
      old: { ...other, "utils/number.ts": numberText },
      next: { ...other, ...next },
      project: { [path]: numberText.replace("size = 1", "size = 10") },
    });
    const parts = [{ line: 1, mine: "export const size = 10;", new: "" }];
    expect(conflicts).toEqual([
      { path, kind: "removed", ...(to ? { to } : {}), parts },
    ]);
    expect(texts).not.toHaveProperty(["src/ui/utils/size.ts"]);
  },
);

test("a file that nobody imports is not a new one", async () => {
  const old: Files = { "components/text.tsx": "export const text = 1;\n" };
  const next: Files = {
    "components/text.tsx": `import { size } from "../utils/size.ts";\n`,
    "components/other.tsx": "export const other = 1;\n",
    "utils/size.ts": `import { space } from "./space.ts";\n`,
    "utils/space.ts": "export const space = 2;\n",
  };
  const { files } = await update({ old, next });
  expect(files).toEqual([
    "components/text.tsx",
    "utils/size.ts",
    "utils/space.ts",
  ]);
});

test("a file without an edit does not bring the file of its names", async () => {
  const result = await update({
    old: { "utils/number.ts": numberText },
    next: { "utils/size.ts": numberText },
  });
  expect(result).toMatchObject({ texts: {}, files: [] });
});

test("the edits of a file do not go to one that the person deleted", async () => {
  const path = "src/ui/utils/number.ts";
  const old: Files = {
    "utils/number.ts": numberText,
    "utils/other.ts": "export const other = 0;\n",
  };
  const next: Files = {
    "utils/other.ts": `${old["utils/other.ts"]}${numberText}`,
  };
  const texts = { [path]: numberText.replace("size = 1", "size = 10") };
  const versions = [old, next];
  const result = await runUpdate({
    config: createConfig(old),
    texts,
    versions,
  });
  expect(result.conflicts).toMatchObject([{ path, kind: "removed" }]);
  expect(result.notes).toMatchObject([{ code: "NOT_FOUND" }]);
});

test("a file that the person deleted comes back when something needs it", async () => {
  const other = "export const other = 1;\n";
  const card = "export const card = 1;\n";
  const old: Files = {
    "components/card.tsx": card,
    "utils/number.ts": numberText,
    "utils/other.ts": other,
  };
  const config = createConfig(old);
  const texts = {
    "src/ui/card.tsx": card,
    "src/ui/utils/number.ts": numberText,
    "src/app.tsx": app,
  };
  const path = "src/ui/utils/other.ts";
  const run = (next: Files) =>
    runUpdate({ config, texts, versions: [old, { ...old, ...next }] });

  // The name that `src/app.tsx` imports is there now.
  const moved = await run({
    "utils/number.ts": "export const space = 2;\n",
    "utils/other.ts": `${other}export const size = 1;\n`,
  });
  expect(moved.texts).toHaveProperty(
    [path],
    `${other}export const size = 1;\n`,
  );
  expect(moved.notes).toMatchObject([{ code: "MOVED" }]);

  const needed = await run({
    "components/card.tsx": `import { other } from "../utils/other.ts";\n${card}`,
  });
  expect(needed.texts).toHaveProperty([path], other);
  expect(needed.notes).toEqual([]);

  // Our new file needs it too.
  const newFile = await run({
    "components/card.tsx": `import { half } from "../utils/half.ts";\n${card}`,
    "utils/half.ts": `import { other } from "./other.ts";\nexport const half = 1;\n`,
  });
  expect(newFile.texts).toHaveProperty([path], other);

  // The person took it out of a file that had it before.
  const versions = [old, old].map((files) => ({
    ...files,
    "components/card.tsx": `import { other } from "../utils/other.ts";\n${card}`,
  }));
  const edited = await runUpdate({ config, texts, versions });
  expect(edited.texts).toEqual(texts);
  expect(edited.notes).toMatchObject([{ code: "NOT_FOUND", path }]);
});

test("a deleted file comes back for a new import in our file", async () => {
  const size = "export const size = 1;\n";
  const card = `import { size } from "../utils/number.ts";\nexport const card = size;\n`;
  const old: Files = { "components/card.tsx": card, "utils/number.ts": size };
  const config = createConfig(old);
  // The person has the value in the file now.
  const texts = {
    "src/ui/card.tsx": "const size = 10;\nexport const card = size;\n",
  };
  const path = "src/ui/utils/number.ts";
  const last = `\n// The end.\n`;
  const run = (oldCard: string, nextFiles: Files, text: string) => {
    const oldFiles: Files = { ...old, "components/card.tsx": oldCard };
    return runUpdate({
      config,
      texts: { "src/ui/card.tsx": text },
      versions: [oldFiles, { "utils/number.ts": size, ...nextFiles }],
    });
  };
  const edited = `${texts["src/ui/card.tsx"]}${last}`;
  const again = `${last}export { size } from "../utils/number.ts";\n`;
  const exported = await run(
    card + last,
    { "components/card.tsx": card + again },
    edited,
  );
  expect(exported.conflicts).toEqual([]);
  expect(exported.texts).toHaveProperty([path], size);
  expect(exported.notes).toEqual([]);

  // The file has another name now, but it needs the same files.
  const renamed = await run(
    card + last,
    { "components/panel.tsx": card + last },
    edited,
  );
  expect(renamed.texts).toEqual({ "src/ui/panel.tsx": edited });
  expect(renamed.notes).toMatchObject([{ code: "NOT_FOUND", path }]);
});

test("a deleted stylesheet comes back for a file that did not need it", async () => {
  const card = "export const card = 1;\n";
  const old: Files = {
    "components/card.tsx": card,
    "components/edge.tsx": `export const edge = <i className="edge" />;\n`,
    "styles/edge.css": "edge {}\n",
  };
  const nextCard = card.replace("1", `<i className="edge" />`);
  const { texts, notes } = await runUpdate({
    config: createConfig(old),
    texts: { "src/ui/card.tsx": card },
    versions: [old, { ...old, "components/card.tsx": nextCard }],
  });
  expect(texts).toEqual({
    "src/ui/card.tsx": nextCard,
    "src/ui/edge.css": "edge {}\n",
  });
  expect(notes).toMatchObject([{ code: "NOT_FOUND", path: "src/ui/edge.tsx" }]);
});

test.each(["src/ui/utils/number/index.ts", "src/ui/utils/number.js"])(
  "a deleted file does not come back next to %s",
  async (path) => {
    const card = "export const card = 1;\n";
    const old: Files = {
      "components/card.tsx": card,
      "utils/number.ts": numberText,
    };
    const nextCard = `import { size } from "../utils/number.ts";\n${card}`;
    const { inWay, notes, texts } = await runUpdate({
      config: createConfig(old),
      texts: {
        "src/ui/card.tsx": card,
        [path]: numberText,
        "src/app.tsx": app,
      },
      versions: [old, { ...old, "components/card.tsx": nextCard }],
    });
    expect(inWay).toEqual([]);
    expect(notes).toMatchObject([
      { code: "NOT_FOUND", path: "src/ui/utils/number.ts" },
    ]);
    expect(texts).toEqual({
      "src/ui/card.tsx": nextCard.replaceAll("../", "./"),
      [path]: numberText,
      "src/app.tsx": app,
    });
  },
);

test.each<{ importText: string } & Pick<UpdateParams, "packages" | "project">>([
  { importText: "../lib/number.ts", project: { "src/lib/number.ts": "" } },
  { importText: "@/lib/number", project: { "src/lib/number.ts": "" } },
  // The alias can mean our file or the one of the person.
  { importText: "@lib/number", project: { "src/lib/number.ts": "" } },
  // The folder has another name than the alias.
  { importText: "@/lib/number", project: { "src/app/_lib/number.ts": "" } },
  // The file is not in the project.
  { importText: "../../../shared/number.ts" },
  { importText: "@acme/ui/number", packages: ["@acme/ui"] },
  // The file of the person has the name of ours, but another ending.
  {
    importText: "./utils/number.js",
    project: { "src/ui/utils/number.js": "" },
  },
  // Vite takes the file of the person here, and TypeScript takes ours.
  {
    importText: "@/ui/utils/number",
    project: { "src/ui/utils/number.js": "" },
  },
  // TypeScript and Vite take the file of the person.
  {
    importText: "./utils/number.mjs",
    project: { "src/ui/utils/number.mts": "" },
  },
])("the import $importText in our file is an edit", async (params) => {
  const { importText, packages, project } = params;
  const card = `import { size } from "../utils/number.ts";\nexport const card = size;\n`;
  const old: Files = {
    "components/card.tsx": card,
    "utils/number.ts": numberText,
  };
  const path = "src/ui/card.tsx";
  const mine = card.replace("../utils/number.ts", importText);
  const options = { old, packages, project: { ...project, [path]: mine } };

  const added = "\nexport const added = 1;\n";
  const kept = await update({
    ...options,
    next: { ...old, "components/card.tsx": card + added },
  });
  expect(kept.texts).toHaveProperty([path], mine + added);
  expect(kept.kept).toEqual([path]);

  const moved = await update({
    ...options,
    next: {
      "components/card.tsx": card.replace("number.ts", "number-parts.ts"),
      "utils/number-parts.ts": numberText,
    },
  });
  expect(moved.conflicts).toMatchObject([{ path, parts: [{ line: 1 }] }]);

  const renamed = await update({
    ...options,
    next: { "components/panel.tsx": card, "utils/number.ts": numberText },
    project: { ...options.project, [path]: mine + added },
  });
  expect(renamed.texts).toHaveProperty(["src/ui/panel.tsx"], mine + added);
});

test.each([
  // The project can have compiled files next to ours.
  {
    importText: "./utils/number.ts",
    project: { "src/ui/utils/number.js": "" },
  },
  // Some projects write `.js` for a TypeScript file.
  { importText: "./utils/number.js" },
  { importText: "@/ui/utils/number" },
])("the import $importText of our file is no edit", async (params) => {
  const { importText, project } = params;
  const card = `import { size } from "../utils/number.ts";\nexport const card = size;\n`;
  const old: Files = {
    "components/card.tsx": card,
    "utils/number.ts": numberText,
  };
  const text = card.replace("../utils/number.ts", importText);
  const { kept, conflicts } = await update({
    old,
    next: { ...old, "components/card.tsx": `${card}\nexport const a = 1;\n` },
    project: { ...project, "src/ui/card.tsx": text },
  });
  expect(kept).toEqual([]);
  expect(conflicts).toEqual([]);
});

test("a deleted file that the new version does not have needs no note", async () => {
  const old: Files = { "utils/number.ts": numberText };
  const result = await runUpdate({
    config: createConfig(old),
    texts: {},
    versions: [old, {}],
  });
  expect(result).toMatchObject({ notes: [], files: [], write: [], remove: [] });
});

test("an edited file that only an earlier version has shows its edits", async () => {
  // A Git merge can bring back a file and its line in `ariakit.json`.
  const path = "src/ui/utils/number.ts";
  const { conflicts, notes } = await runUpdate({
    config: {
      ...createConfig({ "utils/number.ts": "" }),
      version: "2",
      earlier: ["1"],
    },
    texts: { [path]: numberText.replace("space = 2", "space = 20") },
    versions: [{ "utils/number.ts": numberText }, {}],
  });
  const parts = [{ line: 5, mine: "export const space = 20;", new: "" }];
  expect(conflicts).toEqual([{ path, kind: "removed", parts }]);
  expect(notes).toMatchObject([{ code: "EARLIER", path }]);
});

test("the edits of a file from an earlier version have no lines of ours", async () => {
  const { conflicts } = await runUpdate({
    config: {
      ...createConfig({ "utils/number.ts": "" }),
      version: "2",
      earlier: ["1"],
    },
    texts: {
      "src/ui/utils/number.ts": numberText.replace(/^.*\n/, ""),
    },
    versions: [
      { "utils/number.ts": numberText },
      { "utils/number.ts": "export const size = 1;\n" },
      {},
    ],
  });
  expect(conflicts).toMatchObject([{ parts: [{ line: 1, mine: "" }] }]);
});

test("a removed file without some of our lines shows where they were", async () => {
  const path = "src/ui/utils/number.ts";
  const { conflicts } = await update({
    old: { "utils/number.ts": numberText },
    next: {},
    project: { [path]: numberText.replace("export const size = 1;\n", "") },
  });
  const parts = [{ line: 1, mine: "", new: "" }];
  expect(conflicts).toEqual([{ path, kind: "removed", parts }]);
});

test("an import changes when its name moved in an earlier version", async () => {
  const path = "src/ui/utils/number.ts";
  const size = "export const size = 1;\n";
  const spaces = "export const space = 2;\nexport const spaces = 3;\n";
  const old = `${size}\n// The names below can go to other files.\n\n${spaces}`;
  const app = (name: string) =>
    `import { space } from "./ui/utils/${name}.ts";\n`;
  const versions: Files[] = [
    { "utils/number.ts": old },
    { "utils/number.ts": size, "utils/space.ts": spaces },
    {
      "utils/number.ts": `${size}\nexport const other = 1;\n`,
      "utils/space.ts": spaces,
    },
  ];
  const kept = await runUpdate({
    config: createConfig({ "utils/number.ts": old }),
    texts: {
      [path]: old.replace("spaces = 3", "spaces = 30"),
      "src/app.ts": app("number"),
    },
    versions: versions.slice(0, 2),
    sides: { mine: [path], new: [] },
  });
  expect(kept.config.mine).toEqual(["utils/number.ts"]);
  expect(kept.texts).toMatchObject({ "src/app.ts": app("number") });
  const { texts } = await runUpdate({
    config: kept.config,
    texts: kept.texts,
    versions,
    sides: { mine: [], new: [path] },
  });
  expect(texts).toMatchObject({
    "src/app.ts": app("space"),
    "src/ui/utils/space.ts": spaces,
  });
});

test("a word of the code is no name that moved in an earlier version", async () => {
  const size = "export const size = 1;\n";
  const space = "export const space = 2;\n";
  const other = "export const other = 1;\n";
  const project = {
    "src/ui/utils/number.ts": size,
    // The version of this file is still the first one.
    "src/ui/utils/other.ts": other,
    // The app has a variable with the name of ours.
    "src/app.ts": `import { size } from "./ui/utils/number.ts";
vi.mock("./ui/utils/number.ts");
const space = size;
`,
  };
  const { texts, notes } = await runUpdate({
    config: {
      ...createConfig({ "utils/number.ts": "", "utils/other.ts": "" }),
      version: "2",
      earlier: ["1"],
      mine: ["utils/other.ts"],
    },
    texts: project,
    versions: [
      { "utils/number.ts": size + space, "utils/other.ts": other },
      {
        "utils/number.ts": size,
        "utils/space.ts": space,
        "utils/other.ts": other.replace("1", "2"),
      },
    ],
  });
  expect(texts).toMatchObject(project);
  expect(Object.keys(texts)).not.toContain("src/ui/utils/space.ts");
  expect(notes).toEqual([]);
});

test("a conflict has all lines that the new side replaces", async () => {
  const path = "src/ui/utils/number.ts";
  const old = `export const size = 1;

// The space around it.

export const space = (size + 1) * 2;
`;
  const getParts = async (space: string) => {
    const { conflicts, notes } = await update({
      old: { "utils/number.ts": old },
      next: { "utils/number.ts": old.replace("size = 1", "size = 2") },
      // The project has no formatter that we know.
      project: {
        [path]: old.replaceAll(";", "").replace("(size + 1) * 2", space),
      },
    });
    expect(notes).toMatchObject([{ code: "FORMAT", path }]);
    return conflicts.flatMap(({ parts }) => parts);
  };
  const size = {
    line: 1,
    mine: "export const size = 1",
    new: "export const size = 2;",
  };
  const newSpace = "export const space = (size + 1) * 2;";
  for (const space of ["(size + 1) * 2", "size + 1 * 2"]) {
    const mine = `export const space = ${space}`;
    const part = { line: 5, mine, new: newSpace };
    expect(await getParts(space)).toEqual([size, part]);
  }

  // The empty line that is gone does not hide the line after it.
  const mine = "export const size = 1;\n\nexport const space = (2);\n";
  const next = "export const size = 1;\nexport const space = 2;\n";
  const { conflicts } = await update({
    old: { "utils/number.ts": mine.replace("(2)", "2") },
    next: { "utils/number.ts": next },
    project: { [path]: mine },
  });
  const text = "export const space";
  expect(conflicts.flatMap(({ parts }) => parts)).toEqual([
    { line: 2, mine: "", new: `${text} = 2;` },
    { line: 3, mine: `${text} = (2);\n`, new: "" },
  ]);
});

test("a file that no known version has shows all of its lines", async () => {
  const { conflicts } = await runUpdate({
    // Such as after a Git merge that has the files of both sides.
    config: { ...createConfig({ "utils/number.ts": "" }), version: "1" },
    texts: { "src/ui/utils/number.ts": "export const size = 1;\n" },
    versions: [{}, {}],
  });
  const [part] = conflicts.flatMap(({ parts }) => parts);
  expect(part?.mine).toContain("export const size = 1;");
});

test("an answer counts only for its conflict", async () => {
  const names = ["number", "other"];
  const paths = names.map((name) => `src/ui/utils/${name}.ts`);
  const getFiles = (space: number) => {
    const text = numberText.replace("space = 2", `space = ${space}`);
    return names.map((name) => [`utils/${name}.ts`, text] as const);
  };
  const mine = numberText.replace("space = 2", "space = 4");
  const params = {
    old: Object.fromEntries(getFiles(2)),
    // The new version does not have the second file.
    next: Object.fromEntries(getFiles(3).slice(0, 1)),
    project: Object.fromEntries(paths.map((path) => [path, mine])),
  };
  for (const answered of [[], paths.slice(0, 1), paths]) {
    const getSide = ({ path }: Conflict) =>
      answered.includes(path) ? "new" : undefined;
    const { conflicts } = await update({ ...params, getSide });
    const left = paths.filter((path) => !answered.includes(path));
    expect(conflicts.map(({ path }) => path)).toEqual(left);
  }
  // Nobody asks about a file that has a side already.
  const [first = "", second = ""] = paths;
  const { solved } = await update({
    ...params,
    sides: { mine: [first], new: [] },
    getSide: () => "new",
  });
  expect(solved).toMatchObject([
    { path: first, side: "mine" },
    { path: second, side: "new" },
  ]);
});

test("the line of a conflict is where its side starts", async () => {
  const getTexts = (line: string) => `// One.\n${line}export const B = 1;\n`;
  const path = "src/ui/utils/number.ts";
  const params = {
    old: { "utils/number.ts": getTexts("export const A = 1;\n") },
    next: {
      "utils/number.ts": `// New.\n// Two.\n${getTexts("export const A = 2;\n")}`,
    },
    // The person deleted the line that the new version changes.
    project: { [path]: getTexts("") },
  };
  const taken = await update({ ...params, sides: { mine: [], new: [path] } });
  expect(taken.texts[path]?.split("\n")[3]).toBe("export const A = 2;");
  expect(taken.solved).toMatchObject([{ parts: [{ line: 4, mine: "" }] }]);
  const kept = await update({ ...params, sides: { mine: [path], new: [] } });
  expect(kept.texts[path]?.split("\n")[3]).toBe("export const B = 1;");
  expect(kept.solved).toMatchObject([{ parts: [{ line: 4, mine: "" }] }]);
});

test("a chosen file can lose its conflict before the update runs again", async () => {
  const params = {
    old: { "utils/number.ts": numberText },
    next: { "utils/number.ts": numberText.replace("space = 2", "space = 3") },
  };
  const sides = { mine: ["number.ts"], new: [] };
  await expect(update({ ...params, sides })).rejects.toThrow(
    "There is no conflict in number.ts.",
  );
  const { conflicts } = await update({
    ...params,
    sides: { ...sides, isRetry: true },
  });
  expect(conflicts).toEqual([]);
});

test("a chosen side in a renamed file has a note", async () => {
  const path = "src/ui/utils/number.ts";
  const params = {
    old: { "utils/number.ts": numberText },
    next: {
      "utils/number-parts.ts": numberText.replace("space = 2", "space = 3"),
    },
    project: { [path]: numberText.replace("space = 2", "space = 4") },
  };
  const mine = await update({ ...params, sides: { mine: [path], new: [] } });
  expect(mine.notes).toEqual([
    {
      code: "MOVED",
      path,
      message: `${path} is src/ui/utils/number-parts.ts now. Imports can be missing or double in it.`,
    },
  ]);
  // Our own text has all of its imports.
  const next = await update({ ...params, sides: { mine: [], new: [path] } });
  expect(next.notes).toEqual([]);
});

test("a removed file stays with the files that it needs", async () => {
  const old: Files = {
    "utils/a.ts": "export const a = 1;\n",
    "utils/b.ts": `import { a } from "./a.ts";\nexport const b = a;\n`,
  };
  const project = { "src/app.ts": `import { b } from "./ui/utils/b.ts";\n` };
  const { remove, notes } = await update({ old, next: {}, project });
  expect(remove).toEqual([]);
  expect(notes).toMatchObject([
    { code: "GONE", path: "src/app.ts" },
    { code: "GONE", path: "src/ui/utils/b.ts" },
    { code: "GONE", path: "src/ui/utils/a.ts" },
  ]);

  const { texts } = await update({ old, next: {} });
  expect(texts).toEqual({});
});

test("a removed file that stays has a note for each gone name", async () => {
  const names = ["b"];
  const path = "src/ui/card.tsx";
  const card = `import { a } from "../utils/a.ts";\nimport { b } from "../utils/b.ts";\nexport const card = a + b;\n`;
  const { texts, notes } = await update({
    old: {
      "components/card.tsx": card,
      "utils/a.ts": "export const a = 1;\n",
      "utils/b.ts": "export const b = 1;\nexport const c = 1;\n",
    },
    next: { "utils/b.ts": "export const c = 1;\n" },
    project: {
      "src/app.ts": `import { card } from "./ui/card.tsx";\n`,
      [path]: card.replaceAll("../", "./"),
    },
    gone: [{ file: "utils/b.ts", names, hint: "Use c.", since: "2" }],
  });
  // The other file that goes away stays too, so its name is still there.
  expect(texts).toHaveProperty(["src/ui/utils/a.ts"]);
  expect(notes.filter((note) => note.path === path)).toMatchObject([
    { message: expect.stringContaining("It stays, because src/app.ts") },
    {
      message: `${path} imports b, which the new version does not have. Use c.`,
    },
  ]);
});

test("the names of earlier versions do not stop a move", async () => {
  const file = "utils/number.ts";
  const path = "src/ui/utils/number.ts";
  const size = "export const size = 1;\n\n// The end.\n";
  const other = "export const other = 1;\n";
  const old: Files = {
    [file]: `${size}export const half = 1;\nexport const old = 1;\n`,
    "utils/other.ts": other,
  };
  // `half` moved in the second version, and `old` is gone.
  const half: Files = { "utils/half.ts": "export const half = 1;\n" };
  const current: Files = { ...half, [file]: size, "utils/other.ts": "" };
  const next: Files = { ...half, "utils/size.ts": size, "utils/other.ts": "" };
  const project = {
    "src/index.ts": `export * from "./ui/utils/number";\n`,
    "src/lazy.ts": `const load = () => import("./ui/utils/number");\n`,
    // From another branch. The import had no such name before the update.
    "src/old.ts": `import { old } from "./ui/utils/number";\n`,
  };
  const run = (text: string) =>
    runUpdate({
      config: { ...createConfig(current), version: "2", earlier: ["1"] },
      texts: {
        ...project,
        [path]: text,
        "src/ui/utils/half.ts": half["utils/half.ts"] ?? "",
        // The program loads the first version for this file.
        "src/ui/utils/other.ts": other,
      },
      versions: [old, current, next],
    });
  const same = await run(size);
  expect(same.texts).toEqual({
    "src/index.ts": `export * from "./ui/utils/size";\n`,
    "src/lazy.ts": `const load = () => import("./ui/utils/size");\n`,
    "src/old.ts": `import { old } from "./ui/utils/size";\n`,
    "src/ui/utils/size.ts": size,
    "src/ui/utils/half.ts": half["utils/half.ts"],
    "src/ui/utils/other.ts": "",
  });
  expect(same.notes).toContainEqual({
    code: "GONE",
    path: "src/old.ts",
    message: "src/old.ts imports old, which the new version does not have.",
  });

  const edited = size.replace("size = 1", "size = 10");
  const moved = await run(edited);
  expect(moved.conflicts).toEqual([]);
  expect(moved.texts).toEqual({
    ...same.texts,
    "src/ui/utils/size.ts": edited,
  });
});

test("the import of a name of the person has a note, not another path", async () => {
  const path = "src/ui/utils/number.ts";
  const all = "export const all = 1;\n";
  const text = `import { mine, size } from "./ui/utils/number";\n`;
  const { texts, notes } = await update({
    old: { "utils/number.ts": numberText, "utils/all.ts": all },
    next: { "utils/all.ts": all + numberText },
    project: {
      "src/app.tsx": text,
      [path]: `${numberText}export const mine = 1;\n`,
    },
    sides: { mine: [], new: [path] },
  });
  expect(texts["src/app.tsx"]).toBe(
    `import { mine } from "./ui/utils/number";\nimport { size } from "./ui/utils/all";\n`,
  );
  expect(notes).toMatchObject([
    { code: "MOVED", path: "src/app.tsx" },
    {
      code: "GONE",
      message: `src/app.tsx seems to import ${path}, which the new version does not have.`,
    },
  ]);
});

test("only an import with another text has a note", async () => {
  const card = "export const card = 1;\n";
  const { notes } = await update({
    old: { "components/card.ts": card, "utils/number.ts": numberText },
    next: { "components/card.tsx": card, "utils/size.ts": numberText },
    project: {
      "src/app.tsx": `import { card } from "./ui/card";\n${app}`,
      "src/index.ts": `export * from "./ui/card";\nexport * from "./ui/utils/number";\n`,
    },
  });
  expect(notes).toMatchObject([
    { code: "MOVED", path: "src/app.tsx" },
    { code: "MOVED", path: "src/index.ts" },
  ]);
});

test("index.css does not keep a stylesheet that goes away", async () => {
  const { remove, removedStyles, notes } = await update({
    old: { "styles/a.css": "a {}\n" },
    next: {},
    project: { "src/ui/index.css": `@import "./a.css";\n` },
  });
  expect(remove).toMatchObject([{ path: "src/ui/a.css" }]);
  expect(removedStyles).toEqual(["styles/a.css"]);
  expect(notes).toEqual([]);
});

test("a name that is gone has the newest hint, and only once", async () => {
  const names = ["space"];
  const file = "utils/number.ts";
  const importText = `import { space } from "./ui/utils/number";\n`;
  const { notes } = await update({
    old: { [file]: numberText },
    next: { [file]: "export const size = 1;\n" },
    project: {
      "src/app.ts": `${importText}${importText.replace("import", "export")}`,
    },
    gone: [
      { file, names: ["other"], hint: "Other hint.", since: "3" },
      { file, names, hint: "Old hint.", since: "1" },
      { file, names, hint: "Use a gap.", since: "2" },
      { file, names: ["other"], hint: "Other hint.", since: "3" },
    ],
  });
  expect(notes).toEqual([
    {
      code: "GONE",
      path: "src/app.ts",
      message:
        "src/app.ts imports space, which the new version does not have. Use a gap.",
    },
  ]);
});

test("the imports of a file that the person keeps stay", async () => {
  const old: Files = { "utils/number.ts": numberText };
  const next: Files = {
    "utils/size.ts": "export const size = 1;\n",
    "utils/space.ts": "export const space = 2;\n",
  };
  const path = "src/ui/utils/number.ts";
  const project = {
    "src/app.tsx": app,
    [path]: numberText.replace("size = 1", "size = 10"),
  };
  const sides = { mine: [path], new: [] };
  const mine = await update({ old, next, project, sides });
  expect(mine).toMatchObject({ kept: [path], notes: [], files: [] });
  expect(mine.texts).toEqual(project);

  const { texts } = await update({
    old,
    next,
    project,
    sides: { mine: [], new: [path] },
  });
  expect(texts).toEqual({
    "src/app.tsx": app.replace("number", "size"),
    "src/ui/utils/size.ts": next["utils/size.ts"],
  });
});

test("a later update leaves the files of the person alone", async () => {
  const other: Files = { "utils/other.ts": "export const other = 1;\n" };
  const versions: Files[] = [
    { ...other, "utils/number.ts": numberText, "utils/card.ts": secondText },
    {
      ...other,
      "utils/size.ts": "export const size = 1;\n",
      "utils/half.ts": "export const half = 1;\n",
    },
  ];
  const path = "src/ui/utils/number.ts";
  const card = "src/ui/utils/card.ts";
  const texts = {
    "src/app.tsx": `import { size, space } from "./ui/utils/number";
import { half } from "./ui/utils/card";
`,
    // An edited file asks for the names of the earlier versions.
    "src/ui/utils/other.ts": "// Mine.\nexport const other = 1;\n",
    [path]: numberText.replace("size = 1", "size = 10"),
    // This one was never ours.
    [card]: "export const half = 0.5;\n",
  };
  const first = await runUpdate({
    config: createConfig({ ...other, "utils/number.ts": numberText }),
    texts,
    versions,
    sides: { mine: [path], new: [] },
  });
  expect(first.texts).toEqual(texts);
  const second = await runUpdate({ ...first, versions });
  expect(second).toMatchObject({ write: [], remove: [], notes: [] });
  expect(second.files).toEqual(["utils/other.ts"]);
});

test("an import does not go to a file without the name", async () => {
  const other = "export const other = 1;\n";
  const old: Files = {
    "utils/number.ts": "export const size = 1;\n",
    "utils/other.ts": other,
  };
  const path = "src/ui/utils/other.ts";
  const project = {
    "src/app.tsx": app,
    "src/index.ts": `export * from "./ui/utils/number";\n`,
    [path]: other.replace("1", "10"),
  };
  const params: UpdateParams = {
    old,
    next: {
      "utils/other.ts": `export const other = 2;\nexport const size = 1;\n`,
    },
    project,
  };
  const mine = await update({ ...params, sides: { mine: [path], new: [] } });
  const oldPath = "src/ui/utils/number.ts";
  expect(mine.texts).toEqual({ ...project, [oldPath]: old["utils/number.ts"] });
  expect(mine.notes).toMatchObject([{ code: "GONE", path: oldPath }]);

  // The name is nowhere here, and only the note explains it.
  const { notes } = await update({
    ...params,
    next: { ...params.next, "utils/number.ts": "export const half = 1;\n" },
    sides: { mine: [path], new: [] },
  });
  expect(notes).toContainEqual(
    expect.objectContaining({ code: "MOVED", path: "src/app.tsx" }),
  );

  const next = await update({ ...params, sides: { mine: [], new: [path] } });
  expect(next.texts["src/app.tsx"]).toBe(app.replace("number", "other"));
  expect(next.texts).not.toHaveProperty([oldPath]);

  // Only one of two names has a new file.
  const part = await update({
    ...params,
    old: { ...old, "utils/number.ts": numberText },
    next: { ...params.next, "utils/space.ts": "export const space = 2;\n" },
    sides: { mine: [path], new: [] },
  });
  expect(part.texts["src/index.ts"]).toBe(project["src/index.ts"]);
  expect(part.texts).toHaveProperty([oldPath], numberText);
});

test("a removed name that the person keeps needs no note", async () => {
  const path = "src/ui/utils/number.ts";
  const params: UpdateParams = {
    old: { "utils/number.ts": numberText },
    next: { "utils/number.ts": "export const size = 1;\n" },
    project: {
      "src/app.tsx": `import { space } from "./ui/utils/number";\n`,
      [path]: numberText.replace("space = 2", "space = 20"),
    },
  };
  const mine = await update({ ...params, sides: { mine: [path], new: [] } });
  expect(mine).toMatchObject({ notes: [], kept: [path] });
  const other = await update({ ...params, sides: { mine: [], new: [path] } });
  expect(other.notes).toMatchObject([{ code: "GONE", path: "src/app.tsx" }]);
});

test("says that a name is gone when the person deletes its file", async () => {
  const path = "src/ui/utils/number.ts";
  const names = ["size", "space"];
  const { texts, notes } = await update({
    old: { "utils/number.ts": numberText },
    next: {},
    project: {
      "src/app.tsx": app,
      [path]: numberText.replace("size = 1", "size = 10"),
    },
    sides: { mine: [], new: [path] },
    gone: [{ file: "utils/number.ts", names, hint: "Use a gap.", since: "2" }],
  });
  expect(texts).toEqual({ "src/app.tsx": app });
  expect(notes).toEqual([
    {
      code: "GONE",
      path: "src/app.tsx",
      message:
        "src/app.tsx imports size, which the new version does not have. Use a gap.",
    },
  ]);
});

test.each([
  `const load = () => import("./ui/utils/number");\n`,
  `import * as numbers from "./ui/utils/number";\n`,
  `import number from "./ui/utils/number";\n`,
  `export * from "./ui/utils/number";\n`,
  `vi.mock("./ui/utils/number");\n`,
])("says that the file of an import goes away: %s", async (text) => {
  const path = "src/ui/utils/number.ts";
  const params: UpdateParams = {
    old: { "utils/number.ts": numberText },
    next: {},
    project: {
      "src/app.tsx": text,
      [path]: numberText.replace("size = 1", "size = 10"),
    },
  };
  const sides = { mine: [], new: [path] };
  const { texts, notes } = await update({ ...params, sides });
  expect(texts).toEqual({ "src/app.tsx": text });
  expect(notes).toEqual([
    {
      code: "GONE",
      path: "src/app.tsx",
      message: `src/app.tsx seems to import ${path}, which the new version does not have.`,
    },
  ]);
});

test("a mock of an edited file with another name has a note", async () => {
  const path = "src/ui/utils/number.ts";
  const text = `vi.mock("./ui/utils/number");\n`;
  const { notes } = await update({
    old: { "utils/number.ts": numberText },
    next: { "utils/number-parts.ts": numberText },
    project: {
      "src/app.test.ts": text,
      [path]: numberText.replace("size = 1", "size = 10"),
    },
  });
  expect(notes).toMatchObject([{ code: "GONE", path: "src/app.test.ts" }]);
});

test("the names of a deleted file get their new files", async () => {
  const path = "src/ui/utils/number.ts";
  const size = "export const size = 1;\n";
  const project = {
    "src/app.tsx": app,
    "src/index.ts": `export * from "./ui/utils/number";\n`,
    [path]: numberText.replace("size = 1", "size = 10"),
  };
  const params = { old: { "utils/number.ts": numberText }, project };
  const { texts } = await update({
    ...params,
    next: { "utils/size.ts": size },
    sides: { mine: [], new: [path] },
  });
  expect(texts).toEqual({
    "src/app.tsx": app.replace("number", "size"),
    "src/index.ts": `export * from "./ui/utils/size";\n`,
    "src/ui/utils/size.ts": size,
  });

  // The person keeps a file that does not have the name.
  const other = "export const other = 1;\n";
  const otherPath = "src/ui/utils/other.ts";
  const { notes } = await update({
    old: { ...params.old, "utils/other.ts": other },
    project: { ...project, [otherPath]: other.replace("1", "10") },
    next: { "utils/other.ts": other.replace("1", "2") + numberText },
    sides: { mine: [otherPath], new: [path] },
  });
  expect(notes).toMatchObject([
    { code: "MOVED", path: "src/app.tsx" },
    { code: "MOVED", path: "src/index.ts" },
  ]);
});

test("a word that is the name of a file does not keep the file", async () => {
  const project = { "src/app.ts": `export const runtime = "number";\n` };
  const { texts, notes } = await update({
    old: { "utils/number.ts": numberText },
    next: {},
    project,
  });
  expect(texts).toEqual(project);
  expect(notes).toEqual([]);
});

test("an export of all names follows them, or keeps the old file", async () => {
  const old: Files = { "utils/number.ts": numberText };
  const size = "export const size = 1;\n";
  const getExport = (name: string) => `export * from "./ui/utils/${name}";\n`;
  const path = "src/index.ts";
  const project = { [path]: getExport("number") };
  const params = { old, project };
  const splitFiles: Files = {
    "utils/size.ts": size,
    "utils/space.ts": "export const space = 2;\n",
  };
  const split = await update({ ...params, next: splitFiles });
  expect(split.texts[path]).toBe(getExport("size") + getExport("space"));
  expect(split.texts).not.toHaveProperty(["src/ui/utils/number.ts"]);

  // One path cannot mean two files.
  const lazy = {
    "src/lazy.ts": `const load = () => import("./ui/utils/number");\n`,
  };
  const two = await update({ old, next: splitFiles, project: lazy });
  expect(two.texts).toMatchObject(lazy);
  expect(two.texts).toHaveProperty(["src/ui/utils/number.ts"], numberText);

  const other = await update({ ...params, next: { "utils/size.ts": size } });
  expect(other.texts).toEqual({
    ...project,
    "src/ui/utils/number.ts": numberText,
  });
  expect(other.notes).toMatchObject([
    { code: "GONE", path: "src/ui/utils/number.ts" },
  ]);
});

test("a later update does not add an export again", async () => {
  const path = "src/index.ts";
  const text = `export * from "./ui/utils/number";\n`;
  const old: Files = { "utils/number.ts": numberText };
  const [size = "", space = ""] = numberText.split(/\n\n.*\n\n/);
  const next: Files = {
    "utils/number.ts": `${size}\n`,
    "utils/space.ts": space,
  };
  const edited = `// mine\n${numberText}`;
  const project = { [path]: text, "src/ui/utils/number.ts": edited };
  const first = await update({ old, next, project });
  expect(first.texts[path]).toBe(`${text}export * from "./ui/utils/space";\n`);

  // The person does not want it.
  const texts = { ...first.texts, [path]: text };
  const versions = [old, next, { ...next, "utils/space.ts": `\n${space}` }];
  const second = await runUpdate({ config: first.config, texts, versions });
  expect(second.texts[path]).toBe(text);
});

test("the ending of an import says which file it means", async () => {
  const edited = numberText.replace("size = 1", "size = 10");
  const { texts, notes } = await update({
    old: { "utils/number.ts": numberText },
    next: { "utils/number.tsx": numberText },
    project: {
      "src/lazy.ts": `const load = () => import("./ui/utils/number.ts");\n`,
      "src/app.test.ts": `vi.mock("./ui/utils/number.ts");\n`,
      "src/ui/utils/number.ts": edited,
    },
  });
  expect(texts).toEqual({
    "src/lazy.ts": `const load = () => import("./ui/utils/number.tsx");\n`,
    "src/app.test.ts": `vi.mock("./ui/utils/number.ts");\n`,
    "src/ui/utils/number.tsx": edited,
  });
  expect(notes).toMatchObject([
    { code: "GONE", path: "src/app.test.ts" },
    { code: "MOVED", path: "src/lazy.ts" },
  ]);
});

test("an import in the code of the person means a file of before", async () => {
  const size = "export const size = 1;\n";
  const half = "export const half = 1;\n";
  const card = "export const card = 1;\n";
  // `number` is another file in each version.
  const old: Files = { "utils/number.ts": size, "utils/half.ts": half };
  const next: Files = {
    "utils/number.tsx": half,
    "utils/size.ts": size,
    "components/card.tsx": `import { half } from "../utils/number.tsx";\n${card}`,
  };
  const project = {
    "src/index.ts": `export * from "./ui/utils/number";\nexport * from "./ui/utils/half";\n`,
    "src/app.tsx": `import { size } from "./ui/utils/number";\n`,
    "src/ui/utils/half.ts": `// mine\n${half}`,
    "src/ui/card.tsx": card,
  };
  const cardFile: Files = { "components/card.tsx": card };
  const { texts } = await update({
    old: { ...old, ...cardFile },
    next,
    project,
  });
  expect(texts).toEqual({
    "src/index.ts": `export * from "./ui/utils/size";\nexport * from "./ui/utils/number";\n`,
    "src/app.tsx": `import { size } from "./ui/utils/size";\n`,
    "src/ui/utils/number.tsx": `// mine\n${half}`,
    "src/ui/utils/size.ts": size,
    "src/ui/card.tsx": `import { half } from "./utils/number.tsx";\n${card}`,
  });

  // An earlier version had `number.tsx`, and the project has `number.ts`.
  const later = await runUpdate({
    config: { ...createConfig(old), version: "2", earlier: ["1"] },
    texts: {
      "src/app.tsx": project["src/app.tsx"],
      "src/ui/utils/number.ts": size,
      "src/ui/utils/half.ts": project["src/ui/utils/half.ts"],
    },
    versions: [{ "utils/number.tsx": size }, old, next],
  });
  expect(later.texts["src/app.tsx"]).toBe(
    `import { size } from "./ui/utils/size";\n`,
  );
});

test("a file that the person keeps has a note for each gone name", async () => {
  const card = `import { size } from "../utils/number.ts";\nexport const card = size;\n`;
  const path = "src/ui/card.tsx";
  const { notes } = await update({
    old: { "components/card.tsx": card, "utils/number.ts": numberText },
    next: { "utils/number.ts": "export const space = 2;\n" },
    project: {
      "src/app.ts": `import { card } from "./ui/card.tsx";\n`,
      [path]: `import { size } from "./utils/number.ts";\nexport const card = size + 1;\n`,
    },
    sides: { mine: [path], new: [] },
  });
  expect(notes).toMatchObject([{ code: "GONE", path }]);
});

test("a file that the person keeps has a note when nothing imports it", async () => {
  const path = "src/ui/button.styles.ts";
  const importStyles = `import { size } from "./button.styles.ts";\n`;
  const params = {
    old: {
      "components/button.styles.ts": numberText,
      "components/button.tsx": `${importStyles}export const button = size;\n`,
      "utils/other.ts": "export const other = 0;\n",
    },
    next: {
      "components/button.tsx": `${numberText}export const button = size;\n`,
      "utils/other.ts": "export const other = 0;\n",
    },
    sides: { mine: [path], new: [] },
  };
  const mine = numberText.replace("size = 1", "size = 10");
  const { notes, texts } = await update({
    ...params,
    project: { [path]: mine },
  });
  expect(texts).toHaveProperty([path], mine);
  expect(notes).toEqual([
    {
      code: "UNUSED",
      path,
      message:
        "No file of this project seems to import src/ui/button.styles.ts now. If nothing else uses it, make your edit in src/ui/button.tsx, and then delete src/ui/button.styles.ts.",
    },
  ]);

  // The project does not get a new file that nothing needs.
  const split = await update({
    ...params,
    old: { "components/button.styles.ts": numberText },
    next: {
      "utils/size.ts": "export const size = 1;\n",
      "utils/space.ts": "export const space = 2;\n",
    },
    project: { [path]: mine },
  });
  expect(split.texts).toEqual({ [path]: mine });
  expect(split.notes).toMatchObject([
    { message: expect.stringMatching(/ uses it, you can delete it\.$/) },
  ]);

  // A name of the person is only in this file.
  const used = await update({
    ...params,
    project: {
      [path]: `${numberText}export const mine = 1;\n`,
      "src/app.ts": `import { mine } from "./ui/button.styles.ts";\n`,
    },
  });
  expect(used.notes).toEqual([]);
});

test("a style that the person keeps stays in use", async () => {
  const path = "src/ui/card.css";
  const { notes, kept } = await update({
    old: { "styles/card.css": ".card {\n  color: red;\n}\n" },
    next: {},
    project: {
      [path]: ".card {\n  color: blue;\n}\n",
      "src/ui/index.css": `@import "./card.css";\n`,
    },
    sides: { mine: [path], new: [] },
  });
  expect(kept).toEqual([path]);
  expect(notes).toEqual([]);
});

test("the imports in the settings of Storybook change too", async () => {
  const path = ".storybook/preview.tsx";
  const text = `import { size } from "../src/ui/utils/number";\n`;
  const { texts } = await update({
    old: { "utils/number.ts": numberText },
    next: { "utils/number-parts.ts": numberText },
    project: { [path]: text },
  });
  expect(texts[path]).toBe(text.replace("number", "number-parts"));
});

test("a file that is two times in the list is one file", async () => {
  const files: Files = { "utils/number.ts": numberText };
  const config = createConfig(files);
  const path = "src/ui/utils/number.ts";
  const { conflicts } = await runUpdate({
    config: { ...config, files: [...config.files, ...config.files] },
    texts: { [path]: numberText.replace("size = 1", "size = 10") },
    versions: [files, { "utils/number.ts": secondText }],
  });
  expect(conflicts).toMatchObject([{ path }]);
});

test("a new file that is there already is not in the way", async () => {
  const next: Files = {
    "utils/number.ts": `import { a } from "./a.ts";\n${numberText}`,
    "utils/a.ts": "export const a = 1;\n",
  };
  const params = { old: { "utils/number.ts": numberText }, next };
  const path = "src/ui/utils/a.ts";
  const same = { [path]: "export const a = 1;\r\n" };
  const result = await update({ ...params, project: same });
  expect(result).toMatchObject({ inWay: [], texts: same });
  expect(result.files).toContain("utils/a.ts");
  const project = { [path]: "export const a = 2;\n" };
  const other = await update({ ...params, project });
  expect(other.inWay).toEqual([path]);
});

test("one side can be for all conflicts, or for the ones that are left", async () => {
  const [first, second] = ["src/ui/a.ts", "src/ui/b.ts"] as const;
  const getFiles = (value: number): Files => ({
    "components/a.ts": `export const a = ${value};\n`,
    "components/b.ts": `export const b = ${value};\n`,
  });
  const params = {
    old: getFiles(1),
    next: getFiles(2),
    project: {
      [first]: "export const a = 5;\n",
      [second]: "export const b = 5;\n",
    },
  };
  const all = await update({
    ...params,
    sides: { mine: [], new: [], rest: "mine" },
  });
  expect(all).toMatchObject({ conflicts: [], texts: params.project });
  const some = await update({
    ...params,
    sides: { mine: [], new: ["b.ts"], rest: "mine" },
  });
  expect(some.texts).toMatchObject({
    [first]: params.project[first],
    [second]: "export const b = 2;\n",
  });
  expect(some.solved.map(({ path, side }) => [path, side])).toEqual([
    [first, "mine"],
    [second, "new"],
  ]);
  // Without a conflict, there is nothing to choose, and no error.
  const none = await update({
    ...params,
    project: {},
    sides: { mine: [], new: [], rest: "new" },
  });
  expect(none).toMatchObject({ conflicts: [], solved: [], kept: [] });
});

test("a name that two conflicts share needs its folder", async () => {
  const files: Files = {
    "components/number.ts": numberText,
    "utils/number.ts": numberText,
  };
  const edited = numberText.replace("size = 1", "size = 10");
  const paths = ["src/ui/number.ts", "src/ui/utils/number.ts"];
  const params: UpdateParams = {
    old: files,
    next: { "components/number.ts": secondText, "utils/number.ts": secondText },
    project: Object.fromEntries(paths.map((path) => [path, edited])),
  };
  await expect(
    update({ ...params, sides: { mine: ["number.ts"], new: [] } }),
  ).rejects.toThrow(paths.join(", "));
  const [first = "", second = ""] = paths;
  const sides = { mine: [first], new: [second] };
  expect(await update({ ...params, sides })).toMatchObject({
    conflicts: [],
    kept: [first],
  });
});

test("our files can be in a folder that usually has no code", async () => {
  const files: Files = { "utils/number.ts": numberText };
  const config = createConfig(files);
  const { write } = await runUpdate({
    config: { ...config, folders: { ...folders, utils: "build/utils" } },
    texts: { "build/utils/number.ts": numberText },
    versions: [files, { "utils/number.ts": secondText }],
  });
  expect(write).toMatchObject([{ before: numberText, text: secondText }]);
});

const removeSemicolons = (text: string) => text.replaceAll(";\n", "\n");

/** Two ways of the same formatter, such as the ones of Biome. */
const formatters: Formatter[] = [
  { name: "format", format: async (_path, text) => removeSemicolons(text) },
  {
    name: "check",
    format: async (_path, text) =>
      removeSemicolons(text).replaceAll("{ b, a }", "{ a, b }"),
  },
];

test.each(formatters)(
  "the other files show that $name ran",
  async ({ format }) => {
    const importText = `import { b, a } from "./names.ts";\n`;
    const old: Files = {
      // No formatter changes this text.
      "components/a.css": "a {}\n",
      // Both change this one in the same way.
      "components/b.ts": "export const c = 1;\n",
      "components/c.ts": importText,
      "components/names.ts": "export const a = 1;\nexport const b = 1;\n",
    };
    const next: Files = {
      ...old,
      "components/a.css": `@import "tailwindcss";\na {}\n`,
      "components/b.ts": importText,
      "components/c.ts": `import { d } from "./d.ts";\n${importText}`,
      "components/d.ts": `${importText}export const d = 1;\n`,
    };
    const formatAll = async (files: Files) => {
      const texts: Record<string, string> = {};
      for (const [id, text] of Object.entries(files)) {
        const path = getPath(id);
        texts[path] = (await format(path, text)) ?? text;
      }
      return texts;
    };
    const project = await formatAll(old);
    const { texts, kept } = await update({ old, next, project, formatters });
    expect(texts).toEqual(await formatAll(next));
    expect(kept).toEqual([]);

    // It did not run on our files here, so it does not run now.
    const plain = await update({ old, next, formatters });
    expect(plain.texts).toEqual(
      Object.fromEntries(
        Object.entries(next).map(([id, text]) => [getPath(id), text]),
      ),
    );
  },
);

test("a new file gets the format of the other files", async () => {
  const importText = `import { a } from "./new.ts";\n`;
  const old: Files = {
    "components/a.css": "a {}\n",
    "components/b.ts": "export const b = 1;\n",
    "components/c.ts": "export const c = 1;\n",
  };
  const next: Files = {
    ...old,
    "components/c.ts": `${importText}${old["components/c.ts"]}`,
    "components/new.ts": "export const a = 1;\n",
  };
  const formatter: Formatter = {
    name: "format",
    // Biome does not read our CSS.
    format: async (path, text) =>
      path.endsWith(".css") ? undefined : removeSemicolons(text),
  };
  const project = {
    // An edit says nothing about the format, and it stays.
    "src/ui/b.ts": "export const b = 10\r\n",
    "src/ui/c.ts": "export const c = 1\r\n",
    "src/ui/a.css": "a {}\r\n",
  };
  const formatted = { old, next, project, formatters: [formatter] };
  expect((await update(formatted)).texts).toEqual({
    ...project,
    "src/ui/c.ts": `import { a } from "./new.ts"\r\nexport const c = 1\r\n`,
    "src/ui/new.ts": "export const a = 1\r\n",
  });

  // The first file has the same text with and without the formatter.
  const unchanged: Formatter = {
    name: "format",
    format: async (path, text) =>
      path.endsWith("b.ts") ? text : removeSemicolons(text),
  };
  const plain = await update({ old, next, formatters: [unchanged] });
  expect(plain.texts["src/ui/new.ts"]).toBe(next["components/new.ts"]);
});

test("a file in another format does not stop the format of a new one", async () => {
  const old: Files = {
    "components/a.ts": `export const a = "a";\n`,
    "components/b.ts": "export const b = 1;\n",
    "components/c.ts": "export const c = 1;\n",
    "components/d.css": "d {}\n",
    "components/e.css": "e {}\n",
    "components/f.css": "f {}\n",
  };
  const next: Files = {
    ...old,
    "components/c.ts": `import { d } from "./new.ts";\nexport const c = 1;\n`,
    "components/new.ts": "export const d = 1;\n",
  };
  const format = (path: string, text: string) => {
    // It cannot read our CSS, so these files have our own format.
    if (path.endsWith(".css")) return;
    return removeSemicolons(text).replaceAll('"', "'");
  };
  const params = {
    old,
    next,
    formatters: [
      { name: "a", format: async (path, text) => format(path, text) },
      {
        // As good as the first one for the files that are there.
        name: "b",
        format: async (path, text) =>
          format(path, text)?.replace(/(?<=const d = 1)/, " // b"),
      },
    ] satisfies Formatter[],
  };
  const css = {
    "src/ui/d.css": "d {}\n",
    "src/ui/e.css": "e {}\n",
    "src/ui/f.css": "f {}\n",
  };
  const formattedProject = {
    ...css,
    // From before the project had single quotes.
    "src/ui/a.ts": `export const a = "a"\n`,
    "src/ui/b.ts": "export const b = 1\n",
    "src/ui/c.ts": "export const c = 1\n",
  };
  const formatted = await update({ ...params, project: formattedProject });
  expect(formatted.kept).toEqual([]);
  expect(formatted.texts["src/ui/new.ts"]).toBe("export const d = 1\n");

  // This one is only a linter, so it formats nothing.
  const broken: Formatter = { name: "c", format: async () => undefined };
  const { texts } = await update({
    ...params,
    formatters: [broken, ...params.formatters],
    project: formattedProject,
  });
  expect(texts["src/ui/new.ts"]).toBe("export const d = 1\n");

  // Such as a linter that fails for the new file, with the formatter after it.
  const [first] = params.formatters;
  const partial: Formatter = {
    name: "d",
    format: async (path, text) =>
      text.includes("const d") ? undefined : first?.format(path, text),
  };
  const other = await update({
    ...params,
    formatters: [partial, ...params.formatters],
    project: formattedProject,
  });
  expect(other.texts["src/ui/new.ts"]).toBe("export const d = 1\n");

  // Here, most files have our own format.
  const plain = await update({
    ...params,
    project: {
      ...css,
      "src/ui/a.ts": `export const a = "a"\n`,
      "src/ui/b.ts": "export const b = 1;\n",
      "src/ui/c.ts": "export const c = 1;\n",
    },
  });
  expect(plain.texts["src/ui/new.ts"]).toBe("export const d = 1;\n");
});

test("a file from an earlier version gets the format of the other files", async () => {
  const importText = `import { b, a } from "x";\n`;
  const createFiles = (value: number, imports = ""): Files => ({
    "components/a.ts": `${importText}export const c = ${value};\n`,
    "components/b.ts": `${imports}export const d = ${value};\n`,
  });
  const versions = [createFiles(1), createFiles(2), createFiles(3, importText)];
  const [, current = {}, next = {}] = versions;
  // As the two ways of Biome, which only differ for some files.
  const check = (text: string) =>
    removeSemicolons(text).replace("b, a", "a, b");
  const { texts } = await runUpdate({
    config: { ...createConfig(current), version: "2", earlier: ["1"] },
    texts: {
      "src/ui/a.ts": check(current["components/a.ts"] ?? ""),
      // Such as after a Git merge.
      "src/ui/b.ts": "export const d = 1\n",
    },
    versions,
    formatters: [
      { name: "format", format: async (_path, text) => removeSemicolons(text) },
      { name: "check", format: async (_path, text) => check(text) },
    ],
  });
  expect(texts).toEqual({
    "src/ui/a.ts": check(next["components/a.ts"] ?? ""),
    "src/ui/b.ts": check(next["components/b.ts"] ?? ""),
  });
});

test("a slow form runs only on the files that need it", async () => {
  const old: Files = {
    "components/a.ts": "export const a = 1;\n",
    "components/b.ts": "export const b = 1;\n",
    "components/typed.ts": "export const c = 1 as number;\n",
  };
  const next: Files = {
    "components/a.ts": `import { d } from "./new.ts";\nexport const a = 2;\n`,
    "components/b.ts": "export const b = 2;\n",
    "components/typed.ts": "export const c = 2 as number;\n",
    "components/new.ts": "export const d = 1 as number;\n",
  };
  const formatter: Formatter = {
    name: "linter",
    format: async (_path, text) => removeSemicolons(text),
  };
  const slowPaths = new Set<string>();
  const slow: Formatter = {
    name: "linter and types",
    isSlow: true,
    format: async (path, text) => {
      slowPaths.add(path);
      return removeSemicolons(text).replace(" as number", "");
    },
  };
  const project = {
    "src/ui/a.ts": "export const a = 1\n",
    "src/ui/b.ts": "export const b = 1\n",
    // A person ran the linter in the terminal, where it has the types.
    "src/ui/typed.ts": "export const c = 1\n",
  };
  const params = { old, next, project, formatters: [formatter, slow] };
  const { texts, kept } = await update(params);
  expect(texts).toEqual({
    "src/ui/a.ts": `import { d } from "./new.ts"\nexport const a = 2\n`,
    "src/ui/b.ts": "export const b = 2\n",
    "src/ui/typed.ts": "export const c = 2\n",
    "src/ui/new.ts": "export const d = 1 as number\n",
  });
  expect(kept).toEqual([]);
  expect([...slowPaths]).toEqual(["src/ui/typed.ts"]);
});

test("a format that the formatter does not write is not explained", async () => {
  const files = { "utils/number.ts": numberText };
  const params: UpdateParams = {
    old: files,
    next: { "utils/number.ts": secondText },
    project: { "src/ui/utils/number.ts": numberText.replaceAll(" ", "  ") },
  };
  const { conflicts, notes } = await update({ ...params, formatters });
  expect(conflicts).toHaveLength(1);
  expect(notes).toEqual([]);
  const plain = await update(params);
  expect(plain.notes).toMatchObject([{ code: "FORMAT" }]);

  // Without a formatter, the next update needs our whole text.
  const path = "src/ui/utils/number.ts";
  const sides = { mine: [], new: [path] };
  const chosen = await update({ ...params, formatters, sides });
  expect(chosen.texts[path]).toContain("export const half = 1");
  expect(chosen.texts[path]).toContain("export  const  space  =  2;");
  const chosenPlain = await update({ ...params, sides });
  expect(chosenPlain).toMatchObject({ texts: { [path]: secondText } });
  expect(chosenPlain.notes).toEqual([]);
});

test("the format is no part of a conflict with a removed file", async () => {
  const { conflicts } = await update({
    old: { "utils/number.ts": numberText, "utils/other.ts": numberText },
    next: { "utils/other.ts": secondText },
    project: {
      "src/ui/utils/number.ts": removeSemicolons(
        numberText.replace("size = 1", "size = 10"),
      ),
      "src/ui/utils/other.ts": removeSemicolons(numberText),
    },
    formatters,
  });
  const path = "src/ui/utils/number.ts";
  const parts = [{ line: 1, mine: "export const size = 10", new: "" }];
  expect(conflicts).toMatchObject([{ path, kind: "removed", parts }]);
});

test("the code of a person keeps its format when an import moves", async () => {
  const wrap = (text: string) =>
    text.replace(/{ (\w+) } from "(.{20,})"/g, `{\n  $1,\n} from "$2"`);
  const formatter: Formatter = {
    name: "wrap",
    formatOnly: async (_path, text) => wrap(text),
    // The lines that this one sorts are not ours.
    format: async (_path, text) => wrap(text).replace("{ b, a }", "{ a, b }"),
  };
  const importText = `import { size } from "./ui/utils/number";\n`;
  const long = `import { a } from "./a-name-with-many-words";\n`;
  const project = {
    "src/formatted.ts": `import { b, a } from "b";\n${importText}`,
    "src/other.ts": `${long}${importText}`,
  };
  const { texts } = await update({
    old: { "utils/number.ts": numberText },
    next: { "utils/number-parts.ts": numberText },
    project,
    formatters: [formatter],
  });
  const newPath = "./ui/utils/number-parts";
  expect(texts).toMatchObject({
    "src/formatted.ts": `import { b, a } from "b";\nimport {\n  size,\n} from "${newPath}";\n`,
    // Nobody ran the formatter on this file.
    "src/other.ts": `${long}import { size } from "${newPath}";\n`,
  });
});

test("an import of another package is not one of ours", async () => {
  const old: Files = { "utils/number.ts": numberText };
  const next: Files = { "utils/number-parts.ts": numberText };
  const text = `import { size } from "../../src/ui/utils/number";\n`;
  const project = {
    "packages/site/package.json": "{}",
    "packages/site/index.ts": text,
    "node_modules/other/index.ts": text,
    "scripts/index.ts": `import { size } from "../src/ui/utils/number";\n`,
  };
  const { write } = await update({ old, next, project });
  expect(write.map(({ path }) => path).sort()).toEqual([
    "scripts/index.ts",
    "src/ui/utils/number-parts.ts",
  ]);
});

/** Creates one version for each text of the file. */
function createNumberVersions(...texts: string[]) {
  return texts.map((text): Files => ({ "utils/number.ts": text }));
}

/** The person keeps their own lines in the update to the second version. */
async function chooseMine() {
  const path = getPath("utils/number.ts");
  const versions = createNumberVersions(numberText, secondText);
  const texts = { [path]: numberText.replace("size = 1", "size = 10") };
  const chosen = await runUpdate({
    config: createConfig({ "utils/number.ts": "" }),
    texts,
    versions,
    sides: { mine: [path], new: [] },
  });
  const mine = ["utils/number.ts"];
  expect(chosen).toMatchObject({ texts, mine, kept: [path], conflicts: [] });
  return { config: chosen.config, texts, path };
}

test.each([
  { name: "no new version", later: [], mine: ["utils/number.ts"] },
  { name: "the same file", later: [secondText], mine: ["utils/number.ts"] },
  {
    name: "a change in another place",
    later: [secondText.replace("space = 2", "space = 3")],
    // With this change of ours, the file does not look like an old one.
    mine: [],
  },
])(
  "a conflict with a chosen side does not come back with $name",
  async ({ later, mine }) => {
    let { config, texts, path } = await chooseMine();
    const versions = createNumberVersions(numberText, secondText, ...later);
    const expected = (later.at(-1) ?? secondText).replace(
      "size = 2;\nexport const half = 1;",
      "size = 10;",
    );
    for (const _time of ["first", "second", "third"]) {
      const result = await runUpdate({ config, texts, versions });
      expect(result).toMatchObject({ conflicts: [], notes: [], kept: [path] });
      expect(result.texts).toEqual({ [path]: expected });
      expect(result.mine).toEqual(mine);
      ({ config, texts } = result);
    }
  },
);

test("a file with our lines again leaves the list", async () => {
  const { config, texts, path } = await chooseMine();
  const edited = secondText.replace("space = 2", "space = 20");
  const byHand = await runUpdate({
    config,
    texts: { [path]: edited },
    versions: createNumberVersions(numberText, secondText),
  });
  expect(byHand).toMatchObject({ mine: [], kept: [path], write: [] });

  // A new conflict in the same lines, and our side this time.
  const next = secondText.replace("size = 2", "size = 3");
  const versions = createNumberVersions(numberText, secondText, next);
  const { conflicts } = await runUpdate({ config, texts, versions });
  expect(conflicts).toMatchObject([{ path, kind: "lines" }]);
  const sides = { mine: [], new: [path] };
  const chosen = await runUpdate({ config, texts, versions, sides });
  expect(chosen).toMatchObject({ texts: { [path]: next }, mine: [], kept: [] });
});

test("the kept lines import no name that the file declares now", async () => {
  const importLine = `import { size } from "../utils/number.ts";`;
  const code = `\nexport const double = size * 2;\n`;
  const old: Files = {
    "components/text.tsx": `${importLine}\n${code}`,
    "utils/number.ts": "export const size = 1;\n",
  };
  const next: Files = {
    "components/text.tsx": `import { cv } from "clava";\n\nexport const size = 2;\n${code}`,
  };
  const path = "src/ui/text.tsx";
  const mine = `import { size } from "./utils/number.ts";\nimport { a } from "a";`;
  const project = { [path]: `${mine}\n${code}` };
  const { conflicts } = await update({ old, next, project });
  expect(conflicts).toMatchObject([{ path, parts: [{ mine }] }]);
  const sides = { mine: [path], new: [] };
  const { texts } = await update({ old, next, project, sides });
  expect(texts).toEqual({
    [path]: `import { a } from "a";\n\nexport const size = 2;\n${code}`,
  });
});

describe("a file that needs Ariakit Plus now", () => {
  const card = `export const card = 1;\n\nexport const gap = 4;\n`;
  const old = { "components/card.ts": card, "components/box.ts": card };
  const next = { ...old, "components/card.ts": card.replace("1", "2") };
  const locked: FileId[] = ["components/card.ts"];
  const path = "src/ui/card.ts";
  const message = `${path} needs Ariakit Plus now, so the last free version stays.`;

  test.each(["cli", "mcp"] as const)(
    "stays, and says why (%s)",
    async (client) => {
      const project = {
        [path]: card.replace("1", "1; // My edit"),
        "src/app.ts": `import { card } from "./ui/card";\n`,
      };
      const plan = await update({ old, next, locked, project, client });
      // No import of it is a problem, and an edit is no conflict.
      expect(plan.notes).toEqual([{ code: "PLUS", message }]);
      expect(plan).toMatchObject({ write: [], remove: [], conflicts: [] });
      expect(plan.config.files).toContain("components/card.ts");
      // It has its packages already, and the new ones can be others.
      expect(plan.presentFiles).not.toContain("components/card.ts");
    },
  );

  test("stays also when nothing seems to import it", async () => {
    const plan = await update({ old, next, locked });
    expect(plan.remove).toEqual([]);
    expect(plan.texts[path]).toBe(card);
  });

  test("does not come back after the person deleted it", async () => {
    const config = createConfig(old);
    const texts = { "src/ui/box.ts": card };
    const versions = [old, next];
    const plan = await runUpdate({ config, texts, versions, locked });
    expect(plan).toMatchObject({ write: [], notes: [] });
    expect(plan.config.files).toEqual(["components/box.ts"]);
  });

  test("is no new place of a name that was free", async () => {
    const plan = await update({
      old: { "components/box.ts": `export const card = 1;\n` },
      next: {
        "components/box.ts": `export const box = 1;\n`,
        "components/card.ts": card,
      },
      locked,
      project: { "src/app.ts": `import { card } from "./ui/box";\n` },
    });
    expect(plan.texts["src/app.ts"]).toContain("./ui/box");
    expect(plan.notes).toMatchObject([{ code: "GONE", path: "src/app.ts" }]);
    expect(plan.texts[path]).toBeUndefined();
  });

  /** Updates the project of a person without Ariakit Plus 20 times. */
  async function stay(texts: Record<string, string> = {}) {
    let { config, texts: project } = await update({
      old,
      next,
      locked,
      project: texts,
    });
    const versions = [old, next];
    while (versions.length < 21) {
      versions.push(next);
      const plan = await runUpdate({
        config,
        texts: project,
        versions,
        locked,
      });
      ({ config, texts: project } = plan);
    }
    return { config, texts: project, versions };
  }

  test("remembers its version after many updates", async () => {
    const { config, texts, versions } = await stay();
    expect(config.pinned).toEqual({ "components/card.ts": "1" });
    const plan = await runUpdate({ config, texts, versions });
    expect(plan.texts[path]).toBe(next["components/card.ts"]);
    expect(plan).toMatchObject({ conflicts: [], kept: [] });
    expect(plan.config.pinned).toEqual({});
  });

  test("keeps an edit after many updates", async () => {
    const edit = `${card}export const mine = 0;\n`;
    const { config, texts, versions } = await stay({ [path]: edit });
    const plan = await runUpdate({ config, texts, versions });
    expect(plan.texts[path]).toBe(edit.replace("1", "2"));
    // Everybody expects its version, so there is no note about it.
    expect(plan).toMatchObject({ conflicts: [], notes: [] });
  });

  test("is new when the person deleted it and added it again", async () => {
    const { config, texts, versions } = await stay();
    const getFiles = (value: string) => {
      const text = card.replace("1", value);
      return { ...next, "components/card.ts": text };
    };
    // With Ariakit Plus, `add` writes the text of the version of the project,
    // which no earlier version has.
    const current = getFiles("5");
    texts[path] = current["components/card.ts"];
    const newest = getFiles("6");
    const plan = await runUpdate({
      config,
      texts,
      versions: [...versions.slice(0, -1), current, newest],
    });
    expect(plan.texts[path]).toBe(newest["components/card.ts"]);
    expect(plan).toMatchObject({ conflicts: [], kept: [], notes: [] });
  });

  test.each([
    {
      edit: "an undone change",
      first: [1, 1],
      second: [2, 2],
      file: [1, 2],
      isMine: false,
    },
    {
      edit: "an undone change",
      first: [1, 1],
      second: [2, 2],
      file: [2, 1],
      isMine: true,
    },
    {
      edit: "a deleted line",
      first: [1],
      second: [2, 3],
      file: [2],
      isMine: false,
    },
    {
      edit: "an edit in the only line that we changed",
      first: [1],
      second: [2],
      file: [9],
      isMine: false,
    },
  ])("keeps $edit, and says so (in mine: $isMine)", async (params) => {
    const id: FileId = "components/card.ts";
    const getText = (values: number[]) =>
      values
        .map((value, index) => `export const n${index} = ${value};\n`)
        .join("\n// The same line.\n\n");
    const first = { [id]: getText(params.first) };
    const second = { [id]: getText(params.second) };
    const text = getText(params.file);
    // Such as after a Git merge with a person who has Ariakit Plus.
    const config = {
      ...createConfig(first),
      version: "2",
      earlier: ["1"],
      pinned: { [id]: "1" },
      mine: params.isMine ? [id] : [],
    };
    const texts = { [path]: text };
    const plan = await runUpdate({ config, texts, versions: [first, second] });
    expect(plan.texts[path]).toBe(text);
    expect(plan.conflicts).toEqual([]);
    const message = `${path} stayed in the version 1, but it also looks like our file of the version 2, so the update starts there. It can keep old lines of ours, or lose an edit of yours, so compare its result with your text in Git.`;
    expect(plan.notes).toEqual([{ code: "EARLIER", path, message }]);
  });

  test("updates a file that is newer than the project", async () => {
    const getFiles = (first: number, second: number) => ({
      "components/card.ts": `export const a = ${first};\n\n// The same line.\n\nexport const b = ${second};\n`,
    });
    const newer = getFiles(3, 3);
    // As the message about a Git conflict in `ariakit.json` says.
    const config = {
      ...createConfig(newer),
      version: "2",
      earlier: ["1"],
      pinned: { "components/card.ts": "3" },
    };
    const versions = [getFiles(1, 1), getFiles(2, 2), newer, getFiles(4, 3)];
    const texts = { [path]: newer["components/card.ts"] };
    const unedited = await runUpdate({ config, texts, versions });
    expect(unedited.texts[path]).toBe(getFiles(4, 3)["components/card.ts"]);
    expect(unedited).toMatchObject({ conflicts: [], notes: [] });
  });

  test.each([
    ["with an edit", `${card}export const mine = 0;\n`],
    ["without an edit", card],
  ])("is quiet about a version with the same text (%s)", async (_, text) => {
    const config = {
      ...createConfig(old),
      version: "3",
      earlier: ["1", "2"],
      pinned: { "components/card.ts": "1" },
    };
    const texts = { [path]: text, "src/ui/box.ts": card };
    const plan = await runUpdate({ config, texts, versions: [old, old, next] });
    expect(plan.texts[path]).toBe(text.replace("1", "2"));
    expect(plan).toMatchObject({ conflicts: [], notes: [] });
  });

  test("starts at its version when the person chose their side", async () => {
    const edit = `${card}export const mine = 0;\n`;
    const { config, texts, versions } = await stay({ [path]: edit });
    const plan = await runUpdate({
      config: { ...config, mine: ["components/card.ts"] },
      texts,
      versions,
    });
    expect(plan.texts[path]).toBe(edit.replace("1", "2"));
    expect(plan.conflicts).toEqual([]);
  });

  test.each(["cli", "mcp"] as const)(
    "finds a name that moved while it stayed (%s)",
    async (client) => {
      const app = "src/app.ts";
      const project = { [app]: `import { gap } from "./ui/card";\n` };
      const { config, texts, versions } = await stay(project);
      const moved = {
        ...next,
        "components/card.ts": `export const card = 2;\n`,
        "utils/gap.ts": `export const gap = 4;\n`,
      };
      // The name is not in the version of the project any more.
      const plan = await runUpdate({
        client,
        config,
        texts,
        versions: [...versions.slice(0, -1), moved, moved],
      });
      expect(plan.texts["src/ui/utils/gap.ts"]).toBe(moved["utils/gap.ts"]);
      // An agent changes the code of the person itself.
      const code = `import { gap } from "./ui/utils/gap";\n`;
      expect(plan.texts[app]).toBe(client === "cli" ? code : project[app]);
      expect(plan.notes).toMatchObject([{ code: "MOVED" }]);
    },
  );

  test("has no version of its own without a new version", async () => {
    const config = createConfig(old);
    const texts = { [path]: card, "src/ui/box.ts": card };
    const plan = await runUpdate({ config, texts, versions: [old], locked });
    expect(plan.config.pinned).toEqual({});
  });

  test("gets a stylesheet that only its new version needs", async () => {
    const edge = { "styles/edge.css": "edge {}\n" };
    const other = `export const box = \`className="edge"\`;\n`;
    const first = { ...old, "components/box.ts": other, ...edge };
    const second = {
      ...first,
      "components/card.ts": `${card}export const line = \`className="edge"\`;\n`,
    };
    const { config, texts } = await update({
      old: first,
      next: second,
      locked,
    });
    // Nothing uses the stylesheet now.
    delete texts["src/ui/box.ts"];
    delete texts["src/ui/edge.css"];
    const versions = [first, second];
    const plan = await runUpdate({ config, texts, versions });
    expect(plan.texts[path]).toBe(second["components/card.ts"]);
    expect(plan.texts["src/ui/edge.css"]).toBe(edge["styles/edge.css"]);
  });

  test("gets the new text with Ariakit Plus", async () => {
    const first = await update({ old, next, locked });
    const versions = [old, next];
    const { config, texts } = first;
    const plan = await runUpdate({ config, texts, versions });
    expect(plan.texts[path]).toBe(next["components/card.ts"]);
    expect(plan.conflicts).toEqual([]);
  });
});

describe("an update for an agent", () => {
  const button = "components/button.tsx";
  const path = "src/ui/button.tsx";
  const buttonText = `export const Button = 1;

// The names below can go to other files.

export const Group = 1;
export const GroupLabel = 1;
`;
  const buttonOnly = "export const Button = 1;\n";
  const group = {
    "components/group.tsx": `export const Group = 1;
export const GroupLabel = 1;
`,
  } satisfies Files;
  const app = `import { Button, Group } from "./ui/button";\n`;
  const place = `Group, GroupLabel from ${path} are in src/ui/group.tsx now.`;

  test("says where a name is, and leaves the code of the person", async () => {
    // Our own files with an edit get the new import.
    const dialog = (group: string) =>
      `import { Group } from "./${group}.tsx";\n\nexport const Dialog = Group;\n`;
    const edit = (text: string) => `${text}\n// mine\n`;
    const { texts, notes, config } = await update({
      client: "mcp",
      old: { [button]: buttonText, "components/dialog.tsx": dialog("button") },
      next: {
        [button]: buttonOnly,
        "components/dialog.tsx": dialog("group"),
        ...group,
      },
      project: {
        "src/app.tsx": app,
        "src/ui/dialog.tsx": edit(dialog("button")),
      },
    });
    expect(texts).toEqual({
      "src/app.tsx": app,
      [path]: buttonOnly,
      "src/ui/dialog.tsx": edit(dialog("group")),
      "src/ui/group.tsx": group["components/group.tsx"],
    });
    expect(notes).toEqual([{ code: "MOVED", path, message: place }]);
    expect(config.files).toContain("components/group.tsx");
  });

  test("the project gets the new file of a name that it had", async () => {
    const params = { old: { [button]: buttonText }, client: "mcp" } as const;
    const split = await update({
      ...params,
      next: { [button]: buttonOnly, ...group },
    });
    expect(Object.keys(split.texts).sort()).toEqual([path, "src/ui/group.tsx"]);
    // Also when the old file goes away, and the person still imports it.
    const removed = await update({
      ...params,
      next: group,
      project: { "src/app.tsx": app },
      gone: [{ file: button, names: ["Button"], hint: "Use a.", since: "2" }],
    });
    expect(removed.texts).toEqual({
      "src/app.tsx": app,
      "src/ui/group.tsx": group["components/group.tsx"],
    });
    expect(removed.notes).toEqual([
      {
        code: "GONE",
        path,
        message: `Button from ${path} is gone. Use a.`,
      },
      { code: "MOVED", path, message: place },
    ]);
  });

  test("a name that the file still has needs no note", async () => {
    const mine = `${buttonText}\n// mine\n`;
    const params = {
      client: "mcp",
      old: { [button]: buttonText, "components/other.tsx": "export {};\n" },
      next: { ...group, "components/other.tsx": buttonOnly },
      project: { [path]: mine },
    } as const;
    const { texts, notes, solved } = await update(params);
    expect(texts).toMatchObject({ [path]: mine });
    expect(solved).toMatchObject([
      {
        path,
        kind: "removed",
        side: "mine",
        to: ["components/other.tsx", "components/group.tsx"],
      },
    ]);
    // The agent moves the edits there.
    expect(texts).toHaveProperty(["src/ui/group.tsx"]);
    const message = `No file of this project seems to import ${path} now. If nothing else uses it, make the edit of the user in src/ui/other.tsx, src/ui/group.tsx, and then delete ${path}.`;
    expect(notes).toEqual([{ code: "UNUSED", path, message }]);

    // An import in the other code of the project also counts.
    const project = { [path]: mine, "src/app.tsx": app };
    const used = await update({ ...params, project });
    expect(used.texts).toMatchObject(project);
    expect(used.notes).toEqual([]);
  });

  test("a name in the lines of the user has a note with its new file", async () => {
    const mine = buttonText.replace("Label = 1", "Label = 5");
    const params = {
      client: "mcp",
      old: { [button]: buttonText },
      project: { [path]: mine },
    } as const;
    const { texts, notes, solved } = await update({
      ...params,
      next: { [button]: buttonOnly, ...group },
    });
    expect(texts[path]).toContain("export const GroupLabel = 5;");
    expect(texts["src/ui/group.tsx"]).toBe(group["components/group.tsx"]);
    expect(solved).toMatchObject([{ path, kind: "lines", side: "mine" }]);
    const message = `Group, GroupLabel from ${path} are in src/ui/group.tsx in the new version. If the user changed this code, make only their edit there. Then take the old code out of ${path}, and change the imports.`;
    expect(notes).toEqual([{ code: "MOVED", path, message }]);

    // Another file can have a name that this one still has.
    const both = await update({
      ...params,
      next: {
        [button]: buttonText.replace("Label = 1", "Label = 2"),
        "components/other.tsx": "export const Group = 1;\n",
      },
    });
    expect(both.solved).toMatchObject([{ path, kind: "lines" }]);
    expect(both.notes).toEqual([]);

    // Without a new place, the agent must not look for one.
    const gone = await update({
      ...params,
      next: { [button]: buttonOnly },
      gone: [{ file: button, names: ["Group"], hint: "Use a.", since: "2" }],
    });
    expect(gone.notes).toEqual([
      {
        code: "GONE",
        path,
        message: `Group from ${path} has no new place. Use a.`,
      },
      {
        code: "GONE",
        path,
        message: `GroupLabel from ${path} has no new place.`,
      },
    ]);
  });

  test("each conflict keeps the lines of the user, and has ours", async () => {
    const mine = buttonText.replace("Label = 1", "Label = 5");
    const first = `// One.\n// Two.\n${buttonText}`;
    const { texts, notes, conflicts, solved, config, kept } = await update({
      client: "mcp",
      old: { [button]: buttonText },
      next: { [button]: first.replace("Label = 1", "Label = 2") },
      project: { [path]: mine },
    });
    const text = first.replace("Label = 1", "Label = 5");
    expect(texts[path]).toBe(text);
    expect({ notes, conflicts, kept }).toEqual({
      notes: [],
      conflicts: [],
      kept: [path],
    });
    expect(config.version).toBe("2");
    const part = {
      // Our new lines at the start of the file move the one of the user.
      line: text.split("\n").indexOf("export const GroupLabel = 5;") + 1,
      mine: "export const GroupLabel = 5;",
      new: "export const GroupLabel = 2;",
    };
    expect(solved).toEqual([
      { path, kind: "lines", side: "mine", parts: [part] },
    ]);
  });

  test("the line of a conflict without lines of the user", async () => {
    const line = "export const Group = 1;\n";
    const { texts, solved } = await update({
      client: "mcp",
      old: { [button]: buttonText },
      next: {
        [button]: `// One.\n${buttonText.replace(line, "export const Group = 2;\n")}`,
      },
      project: { [path]: buttonText.replace(line, "") },
    });
    const lines = texts[path]?.split("\n") ?? [];
    expect(solved).toMatchObject([
      {
        parts: [
          { line: lines.indexOf("export const GroupLabel = 1;") + 1, mine: "" },
        ],
      },
    ]);
  });

  test("a file that stays with an edit says which names have no new place", async () => {
    const params: UpdateParams = {
      client: "mcp",
      old: { [button]: buttonText },
      next: group,
      project: { [path]: buttonText.replace("Label = 1", "Label = 5") },
      gone: [{ file: button, names: ["Button"], hint: "Use a.", since: "2" }],
    };
    const { texts, notes, solved } = await update(params);
    expect(texts).toEqual({
      ...params.project,
      "src/ui/group.tsx": group["components/group.tsx"],
    });
    expect(solved).toMatchObject([
      { path, kind: "removed", to: ["components/group.tsx"] },
    ]);
    const message = `Button from ${path} has no new place. Use a.`;
    expect(notes).toContainEqual({ code: "GONE", path, message });

    // A file of the person is where the new one must go.
    const other = "src/ui/group.tsx";
    const inWay = await update({
      ...params,
      project: { ...params.project, [other]: "export const Mine = 1;\n" },
    });
    expect(inWay.inWay).toEqual([]);
    expect(inWay.solved).toMatchObject([{ path, to: [] }]);
    expect(inWay.notes).toContainEqual({
      code: "GONE",
      path,
      message: `Group from ${path} has no new place, because these files are in the way of new ones: ${other}.`,
    });
  });

  test("a file of the person in the place of a new one stays", async () => {
    const other = "src/ui/group.tsx";
    const params: UpdateParams = {
      client: "mcp",
      old: { [button]: buttonText },
      next: { [button]: buttonOnly, ...group },
      project: { [other]: "export const Mine = 1;\n" },
    };
    const { inWay, texts, notes } = await update(params);
    expect(inWay).toEqual([]);
    expect(texts).toEqual({ [path]: buttonOnly, ...params.project });
    const message = `Group, GroupLabel from ${path} are gone, because these files are in the way of new ones: ${other}.`;
    expect(notes).toEqual([{ code: "GONE", path, message }]);
    // The same when the new file needs the one with the name of theirs.
    const label = "src/ui/label.tsx";
    const nested = await update({
      ...params,
      next: {
        [button]: buttonOnly,
        "components/group.tsx": `import { a } from "./label.tsx";\n${group["components/group.tsx"]}`,
        "components/label.tsx": "export const a = 1;\n",
      },
      project: { [label]: "export const Mine = 1;\n" },
    });
    expect(nested.inWay).toEqual([]);
    expect(Object.keys(nested.texts).sort()).toEqual([path, label]);
    expect(nested.notes).toEqual([
      {
        code: "GONE",
        path,
        message: message.replace(`: ${other}`, `: ${label}`),
      },
    ]);
    // Not when another file of ours needs the new one.
    const dialog = "components/dialog.tsx";
    const dialogText = `import { Group } from "./group.tsx";\n`;
    const needed = await update({
      ...params,
      old: { ...params.old, [dialog]: "export {};\n" },
      next: { ...params.next, [dialog]: dialogText },
    });
    expect(needed.inWay).toEqual([other]);
  });

  test("our new file is not in the way when it is there already", async () => {
    const other = "src/ui/group.tsx";
    const text = group["components/group.tsx"];
    const formatter: Formatter = {
      name: "Prettier",
      format: async (_path, text) => text.replaceAll(";", ""),
    };
    const crlfText = text.replaceAll("\n", "\r\n");
    for (const [there, formatters] of [
      [text, []],
      [crlfText, []],
      [text.replaceAll(";", ""), [formatter]],
    ] as const) {
      const { texts, notes, config } = await update({
        client: "mcp",
        old: { [button]: buttonText },
        next: { [button]: buttonOnly, ...group },
        project: { [other]: there },
        formatters: [...formatters],
      });
      expect(texts[other]).toBe(there);
      expect(notes).toEqual([{ code: "MOVED", path, message: place }]);
      expect(config.files).toContain("components/group.tsx");
    }
  });

  test("a name can move to a file that the project has", async () => {
    const other = "src/ui/group.tsx";
    const row = "export const Row = 1;\n";
    const groupId = "components/group.tsx";
    const nextGroup = `${row}\n// The names below are new.\n\n${group[groupId]}`;
    const params: UpdateParams = {
      client: "mcp",
      old: { [button]: buttonText, [groupId]: row },
      next: { [button]: buttonOnly, [groupId]: nextGroup },
    };
    const moved = { code: "MOVED", path, message: place };
    const unedited = await update(params);
    expect(unedited.texts).toEqual({ [path]: buttonOnly, [other]: nextGroup });
    expect(unedited.notes).toEqual([moved]);
    const project = { [other]: row.replace("1", "5") };
    const edited = await update({ ...params, project });
    expect(edited.texts[other]).toBe(nextGroup.replace("Row = 1", "Row = 5"));
    expect(edited.notes).toEqual([moved]);

    // The lines of the person are where the new names are.
    const mine = `${row}\nexport const Mine = 1;\n`;
    const conflict = { ...params, project: { [other]: mine } };
    const chosen = await update(conflict);
    expect(chosen.texts[other]).toBe(mine);
    expect(chosen.notes).toEqual(
      ["Group", "GroupLabel"].map((name) => ({
        code: "MOVED",
        path,
        message: `${name} from ${path} is in ${other} when you bring in its new lines.`,
      })),
    );
  });

  test("a file that is gone stays when its new file has the lines of the user", async () => {
    const other = "src/ui/group.tsx";
    const row = "export const Row = 1;\n";
    const groupId = "components/group.tsx";
    const dialogId = "components/dialog.tsx";
    const mine = `${row}\nexport const Mine = 1;\n`;
    const dialog = `import { Group } from "./button.tsx";\nexport {};\n`;
    const oldButton = buttonText.replace(/export const Button.*\n/, "");
    const { notes, texts, solved } = await update({
      client: "mcp",
      old: { [button]: buttonText, [groupId]: row, [dialogId]: "export {};\n" },
      // The old file is gone, too.
      next: {
        [groupId]: `${row}\n${group[groupId]}`,
        [dialogId]: "export {};\n",
      },
      project: {
        [path]: oldButton,
        [other]: mine,
        "src/ui/dialog.tsx": dialog,
      },
    });
    expect(texts[other]).toBe(mine);
    // Nothing is broken before the agent merges both files.
    expect(texts[path]).toBe(oldButton);
    expect(texts["src/ui/dialog.tsx"]).toBe(dialog);
    expect(solved).toMatchObject([
      { path: other, kind: "lines", side: "mine" },
      { path, kind: "removed", side: "mine", to: [groupId] },
    ]);
    // No note says that the names are in the new file already.
    expect(notes).toEqual([]);
  });

  test("a name can have moved in an earlier version", async () => {
    const versions: Files[] = [
      { [button]: buttonText },
      { [button]: buttonOnly, ...group },
      { [button]: `${buttonOnly}\nexport const Icon = 1;\n`, ...group },
    ];
    const [first = {}] = versions;
    const project = {
      [path]: buttonText.replace("GroupLabel = 1", "GroupLabel = 2"),
    };
    const kept = await runUpdate({
      client: "mcp",
      config: createConfig(first),
      texts: project,
      versions: versions.slice(0, 2),
    });
    expect(kept.config.mine).toEqual([button]);
    // Such as after a Git merge that brings the old file back.
    const { notes, texts } = await runUpdate({
      client: "mcp",
      config: { ...createConfig(first), version: "2", earlier: ["1"] },
      texts: { [path]: buttonText },
      versions,
    });
    expect(notes).toContainEqual({ code: "MOVED", path, message: place });
    expect(texts["src/ui/group.tsx"]).toBe(group["components/group.tsx"]);
  });

  test.each([
    {
      code: "FORMAT",
      earlier: numberText,
      mine: numberText.replaceAll(";\n", "\n"),
    },
    {
      code: "EARLIER",
      earlier: numberText.replace("size = 1", "size = 10"),
      mine: numberText
        .replace("size = 1", "size = 10")
        .replace("space = 2", "space = 4"),
    },
  ])(
    "the $code note of a renamed file is for its new file",
    async ({ code, earlier, mine }) => {
      const oldPath = "src/ui/utils/number.ts";
      const newPath = "src/ui/utils/number-parts.ts";
      const newText = numberText.replace("space = 2", "space = 3");
      const { solved, notes } = await runUpdate({
        client: "mcp",
        config: {
          ...createConfig({ "utils/number.ts": "" }),
          version: "2",
          earlier: ["1"],
        },
        texts: { [oldPath]: mine },
        versions: [
          { "utils/number.ts": earlier },
          { "utils/number.ts": numberText },
          { "utils/number-parts.ts": newText },
        ],
      });
      expect(solved).toMatchObject([{ path: newPath, side: "mine" }]);
      expect(notes).toContainEqual({
        code,
        path: newPath,
        message: expect.stringContaining(oldPath),
      });
    },
  );

  test("the edits of a renamed file are in its new file", async () => {
    const oldPath = "src/ui/utils/number.ts";
    const newPath = "src/ui/utils/number-parts.ts";
    const params: UpdateParams = {
      client: "mcp",
      old: { "utils/number.ts": numberText },
      next: {
        "utils/number-parts.ts": numberText.replace("space = 2", "space = 3"),
      },
    };
    const helper = numberText.replace("1;\n", "1;\nexport const helper = 1;\n");
    const { texts, notes } = await update({
      ...params,
      project: { [oldPath]: helper },
    });
    expect(texts[newPath]).toContain("export const helper = 1;");
    const message = `size, helper, space from ${oldPath} are in ${newPath} now.`;
    expect(notes).toEqual([{ code: "MOVED", path: oldPath, message }]);
    const chosen = await update({
      ...params,
      project: { [oldPath]: numberText.replace("space = 2", "space = 4") },
    });
    expect(chosen.solved).toMatchObject([{ path: newPath, side: "mine" }]);
    expect(chosen.notes[0]).toEqual({
      code: "MOVED",
      path: oldPath,
      message: `${oldPath} is ${newPath} now. Imports can be missing or double in it.`,
    });
  });
});

import { existsSync, renameSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import { formatConfig } from "./config.ts";
import type {
  Conflict,
  Plan,
  ProjectConfig,
  Result,
  UpdateOptions,
} from "./protocol.ts";
import { getVersion, TEST_NOTICE } from "./test-utils/fixtures.ts";
import { createFolder } from "./test-utils/project.ts";
import { startSignedInServer as startSignedIn } from "./test-utils/sign-in.ts";
import {
  addFakePrettier,
  createUpdateProject,
} from "./test-utils/update-project.ts";
import type {
  CreateUpdateProjectParams,
  UpdateProject,
} from "./test-utils/update-project.ts";
import { planUpdate } from "./update.ts";

const ids: CreateUpdateProjectParams["ids"] = [
  "components/dialog.tsx",
  "components/separator.tsx",
];

/** With a real formatter, because each file needs some processes. */
const fewIds: typeof ids = ["components/button.tsx"];

/** In milliseconds. The processes are slow on a busy machine. */
const FORMAT_TIMEOUT = 60_000;

const oldVersion = "2026-12-01";
const newVersion = "2026-12-15";

type Context = Awaited<ReturnType<typeof startSignedIn>>;

function getFileRequests(context: Context) {
  return context.getRequests().filter((path) => path.includes("/files?"));
}

function plan({ path }: UpdateProject, options: Partial<UpdateOptions> = {}) {
  return planUpdate({ client: "cli", project: path, ...options });
}

function getValue(result: Result<Plan>) {
  if (result.ok) return result.value;
  throw new Error(`${result.code}: ${result.message}`);
}

function getConflicts(result: Result<Plan>): Conflict[] {
  if (!result.ok && result.code === "CONFLICT") return result.data.conflicts;
  throw new Error("The result is not a conflict");
}

/** The files of a project that always had the new version. */
function readNew(project: UpdateProject) {
  return {
    ...project.readAll(),
    "ariakit.json": expect.stringContaining(`"earlier": [\n    "2026-12-01"`),
  };
}

test.each<{
  format?: string;
  packageName?: string;
  ids: CreateUpdateProjectParams["ids"];
}>([
  { ids },
  { format: "prettier", packageName: "prettier", ids: fewIds },
  { format: "oxfmt", packageName: "oxfmt", ids: fewIds },
  { format: "biome format", packageName: "@biomejs/biome", ids: fewIds },
  { format: "biome check", packageName: "@biomejs/biome", ids: fewIds },
])(
  "without an edit, an update is the same as a new add ($format)",
  async ({ format, packageName, ids }) => {
    await using _context = await startSignedIn();
    const installed = packageName ? [packageName] : [];
    using project = createUpdateProject({
      version: oldVersion,
      ids,
      installed,
    });
    using other = createUpdateProject({ version: newVersion, ids, installed });
    for (const { write, format: run } of [project, other]) {
      write(".prettierrc", `{ "semi": false, "tabWidth": 4 }`);
      write(".oxfmtrc.json", `{ "semi": false, "tabWidth": 4 }`);
      if (format) {
        await run(format);
      }
    }
    const value = getValue(await plan(project));
    expect(value.kept).toEqual([]);
    project.apply(value);
    expect(project.readAll()).toEqual(readNew(other));
    // The second time, there is nothing to do.
    expect(getValue(await plan(project))).toMatchObject({
      from: newVersion,
      to: newVersion,
      write: [],
      remove: [],
      kept: [],
    });
  },
  FORMAT_TIMEOUT,
);

test("an update keeps CRLF, another folder, and the lines of Next.js", async () => {
  await using _context = await startSignedIn();
  const params = {
    name: "next",
    ids,
    folders: {
      examples: "components/examples",
      components: "components/ui",
      styles: "styles",
      utils: "lib/ui",
    },
  } as const;
  using project = createUpdateProject({ ...params, version: oldVersion });
  using other = createUpdateProject({ ...params, version: newVersion });
  expect(project.read("components/ui/button.tsx")).toContain(`"use client";`);
  for (const { change, read, write } of [project, other]) {
    await change((text) => text.replaceAll("\n", "\r\n"));
    for (const path of ["ariakit.json", "styles/index.css"]) {
      write(path, read(path).replaceAll("\n", "\r\n"));
    }
  }
  const page = "app/page.tsx";
  project.write(page, `import { ButtonGroup } from "@/components/ui/button";`);
  const value = getValue(await plan(project));
  project.apply(value);
  const files = project.readAll();
  const path = "components/ui/button-group.tsx";
  expect(files[page]).toBe(
    `import { ButtonGroup } from "@/components/ui/button-group";`,
  );
  expect(files[path]).toContain("\r\n");
  expect(files["ariakit.json"]).toContain(`"files": [\r\n`);
  const { [page]: _page, [path]: _group, ...rest } = files;
  const { [page]: _otherPage, ...otherRest } = other.readAll();
  expect({ ...rest, "ariakit.json": "" }).toEqual({
    ...otherRest,
    "ariakit.json": "",
  });
});

test("an update keeps an edit in each file", async () => {
  await using _context = await startSignedIn();
  using project = createUpdateProject({ version: oldVersion, ids });
  using other = createUpdateProject({ version: newVersion, ids });
  const edge = project.getPath("components/edge.ts");
  for (const { change } of [project, other]) {
    await change((text, path) =>
      path === edge ? text : `/* mine */\n${text}`,
    );
  }
  const value = getValue(await plan(project));
  expect(value.kept).toEqual(
    other.readConfig().files.map(other.getPath).sort(),
  );
  project.apply(value);
  expect(project.readAll()).toEqual(readNew(other));
});

/** An edit in the function that is in another file of the new version. */
function editGroup(project: UpdateProject) {
  const path = project.getPath("components/button.tsx");
  const text = project.read(path).replace(`role="group"`, `role="toolbar"`);
  project.write(path, text);
  return path;
}

test("changes index.css with the styles", async () => {
  await using _context = await startSignedIn();
  using project = createUpdateProject({ version: oldVersion, ids });
  using other = createUpdateProject({ version: newVersion, ids });
  const { files, ...config } = project.readConfig();
  const button = "styles/button.css";
  const indexPath = project.getPath("styles/index.css");
  const indexCss = project.read(indexPath);
  // The new version adds one stylesheet and removes another.
  project.remove(project.getPath(button));
  project.write(project.getPath("styles/old.css"), "a {}\n");
  project.write(indexPath, indexCss.replace("button.css", "old.css"));
  const newConfig: ProjectConfig = {
    ...config,
    // Each version is there only once, also when a project went back.
    earlier: [newVersion],
    files: [...files.filter((id) => id !== button), "styles/old.css"],
  };
  project.write("ariakit.json", formatConfig(newConfig));

  const value = getValue(await plan(project, { new: ["old.css"] }));
  project.apply(value);
  expect(project.readConfig().earlier).toEqual([oldVersion]);
  expect(project.read(indexPath)).not.toContain("old.css");
  // The person can have the lines in another order.
  const getLines = (text = "") => text.split("\n").sort();
  expect(getLines(project.read(indexPath))).toEqual(
    getLines(other.read(indexPath)),
  );
  expect(project.readAll()).toEqual({
    ...readNew(other),
    [indexPath]: expect.any(String),
  });
});

test("takes a stylesheet out of index.css when it goes away", async () => {
  await using _context = await startSignedIn();
  using project = createUpdateProject({ version: oldVersion, ids });
  const indexPath = project.getPath("styles/index.css");
  const indexCss = project.read(indexPath);
  project.write(project.getPath("styles/old.css"), "a {}\n");
  project.write(indexPath, `${indexCss}@import "./old.css";\n`);
  const { files, ...config } = project.readConfig();
  const newConfig = { ...config, files: [...files, "styles/old.css" as const] };
  project.write("ariakit.json", formatConfig(newConfig));
  project.apply(getValue(await plan(project, { new: ["old.css"] })));
  expect(project.read(indexPath)).toBe(indexCss);
});

test("says when index.css is not there", async () => {
  await using _context = await startSignedIn();
  using project = createUpdateProject({ version: oldVersion, ids });
  const { files, ...config } = project.readConfig();
  const button = "styles/button.css";
  project.remove(project.getPath(button));
  const path = project.getPath("styles/index.css");
  project.remove(path);
  const newFiles = files.filter((id) => id !== button);
  project.write("ariakit.json", formatConfig({ ...config, files: newFiles }));
  const { write, notes } = getValue(await plan(project));
  const message = `${path} is not there, so it is not updated.`;
  expect(notes).toEqual([{ code: "NOT_FOUND", path, message }]);
  expect(write.map((file) => file.path)).not.toContain(path);

  // Nobody needs it when all styles stay.
  using other = createUpdateProject({ version: oldVersion, ids });
  other.remove(path);
  expect(getValue(await plan(other)).notes).toEqual([]);
});

test("keeps a file of the list, until it has our new text", async () => {
  await using _context = await startSignedIn();
  using project = createUpdateProject({ version: newVersion, ids });
  using old = createUpdateProject({ version: oldVersion, ids });
  const path = project.getPath("styles/ui.css");
  const text = project.read(path);
  const config: ProjectConfig = {
    ...project.readConfig(),
    earlier: [oldVersion],
    mine: ["styles/ui.css"],
  };
  project.write("ariakit.json", formatConfig(config));
  project.write(path, old.read(path));
  expect(getValue(await plan(project))).toMatchObject({
    write: [],
    kept: [path],
    notes: [],
  });

  project.write(path, text);
  project.apply(getValue(await plan(project)));
  expect(project.readConfig()).not.toHaveProperty("mine");
  expect(project.read(path)).toBe(text);
});

test("an update follows the settings of the project", async () => {
  await using _context = await startSignedIn();
  using project = createUpdateProject({ version: newVersion, ids });
  // The person can write this file in another format.
  const config = JSON.stringify(project.readConfig());
  project.write("ariakit.json", config);
  expect(getValue(await plan(project)).write).toEqual([]);

  const packageJson = JSON.parse(project.read("package.json"));
  packageJson.dependencies.next = "^16.0.0";
  project.write("package.json", JSON.stringify(packageJson));
  project.write("tsconfig.json", "{}");
  project.write("tsconfig.app.json", "{}");
  // This one has the settings of the config, but another version.
  using old = createUpdateProject({ version: oldVersion, ids });
  const path = project.getPath("components/button.tsx");
  project.write(path, old.read(path));
  const newConfig = { ...project.readConfig(), earlier: [oldVersion] };
  project.write("ariakit.json", JSON.stringify(newConfig));
  const value = getValue(await plan(project));
  expect(value).toMatchObject({ kept: [], notes: [{ code: "EARLIER" }] });
  project.apply(value);
  // Only the person or an agent changes `useClient`.
  const settings = { endings: "remove", useClient: false };
  expect(project.readConfig()).toMatchObject(settings);
  const text = project.read(path);
  expect(text).not.toContain("use client");
  expect(text).toMatch(/from "\.\/button\.styles"/);
  expect(getValue(await plan(project)).write).toEqual([]);
});

test("a person chooses a side for a conflict", async () => {
  await using context = await startSignedIn({ plus: true });
  context.server.notice = TEST_NOTICE;
  using project = createUpdateProject({ version: oldVersion, ids });
  const app = `import { ButtonGroup } from "./components/ui/button.tsx";\n`;
  project.write("src/App.tsx", app);
  const path = editGroup(project);
  const files = project.readAll();
  const conflicts = getConflicts(await plan(project));
  expect(conflicts).toEqual([
    { path, kind: "lines", parts: [expect.objectContaining({ new: "" })] },
  ]);
  const [part] = conflicts.flatMap(({ parts }) => parts);
  const lines = files[path]?.split("\n").slice((part?.line ?? 0) - 1);
  expect(part?.mine).toContain(`role="toolbar"`);
  expect(lines?.join("\n").startsWith(part?.mine ?? "?")).toBe(true);
  expect(project.readAll()).toEqual(files);

  // An agent gets the lines to merge, and the plan has no open conflict.
  const agentPlan = await plan(project, { client: "mcp" });
  expect(agentPlan).toMatchObject({ ok: true, notice: TEST_NOTICE });
  expect(getValue(agentPlan).conflicts).toEqual([
    { path, kind: "lines", side: "mine", parts: [expect.anything()] },
  ]);

  const mine = getValue(await plan(project, { mine: ["button.tsx"] }));
  const edge = project.getPath("components/edge.ts");
  expect(mine).toMatchObject({ kept: [path], remove: [{ path: edge }] });
  // The import in the app stays, because the old file still has the name.
  expect(mine.notes).toEqual([]);
  expect(mine.write.map((file) => file.path)).toEqual([
    path,
    project.getPath("styles/ui.css"),
    "ariakit.json",
  ]);

  const next = getValue(await plan(project, { new: [`./${path}`] }));
  expect(next).toMatchObject({ kept: [], remove: [{ path: edge }] });
  project.apply(next);
  using other = createUpdateProject({
    version: newVersion,
    ids: [...ids, "components/button-group.tsx"],
  });
  other.write("src/App.tsx", app.replace("button.tsx", "button-group.tsx"));
  expect(project.readAll()).toEqual(readNew(other));
});

test("has no plan that nobody can write", async () => {
  await using _context = await startSignedIn();
  using project = createUpdateProject({ version: oldVersion, ids });
  using folder = createFolder();
  const source = join(project.path, "src/components");
  const target = join(folder.path, "components");
  renameSync(source, target);
  symlinkSync(target, source, "junction");
  expect(await plan(project)).toMatchObject({
    code: "CONFIG",
    message: expect.stringContaining("leads out of the project"),
  });
});

test("refuses a side that fits no conflict", async () => {
  await using context = await startSignedIn({ plus: true });
  context.server.notice = TEST_NOTICE;
  using project = createUpdateProject({ version: oldVersion, ids });
  const path = editGroup(project);
  const options = [
    { mine: ["dialog.tsx"] },
    { new: ["src/button.tsx"] },
    { mine: [path], new: ["button.tsx"] },
  ];
  for (const option of options) {
    const result = await plan(project, option);
    expect(result).toMatchObject({
      ok: false,
      code: "REQUEST",
      notice: TEST_NOTICE,
    });
  }
});

test("the code of the person stays when an import is not ours", async () => {
  await using _context = await startSignedIn();
  using project = createUpdateProject({ version: oldVersion, ids });
  const packageJson = JSON.parse(project.read("package.json"));
  packageJson.imports = { "#design/button": "./src/controls.ts" };
  project.write("package.json", JSON.stringify(packageJson));
  const files = {
    "src/controls.ts": `export const ButtonGroup = "div";\n`,
    "src/App.tsx": `import { ButtonGroup } from "#design/button";\n`,
    "src/guide.ts": `export const before = \`
import { ButtonGroup } from "./components/ui/button";
\`;
`,
    "src/other.tsx": `import { ButtonGroup } from "#kit/button";\n`,
  };
  for (const [path, text] of Object.entries(files)) {
    project.write(path, text);
  }
  const value = getValue(await plan(project));
  project.apply(value);
  expect(project.readAll()).toMatchObject(files);
  const newFile = project.getPath("components/button-group.tsx");
  const place = `ButtonGroup from ${project.getPath("components/button.tsx")} is in ${newFile} now.`;
  expect(value.notes).toEqual([
    {
      code: "MOVED",
      path: "src/guide.ts",
      message: `${place} Check "./components/ui/button" in src/guide.ts by hand.`,
    },
    {
      code: "MOVED",
      path: "src/other.tsx",
      message: `${place} Check "#kit/button" in src/other.tsx by hand.`,
    },
  ]);
});

test("changes the imports of a name that is in another file now", async () => {
  await using _context = await startSignedIn();
  using project = createUpdateProject({ version: oldVersion, ids });
  const files = {
    "src/App.tsx": `import { Button, ButtonGroup } from "./components/ui/button";\n`,
    "src/pages/home.tsx": `import * as ui from "../components/ui/button";
export const Group = ui.ButtonGroup;
`,
    "src/other.tsx": `import { ButtonGroup } from "./button";\n`,
  };
  for (const [path, text] of Object.entries(files)) {
    project.write(path, text);
  }
  const value = getValue(await plan(project));
  const { notes, write } = value;
  project.apply(value);
  const newFile = project.getPath("components/button-group.tsx");
  const place = `ButtonGroup from ${project.getPath("components/button.tsx")} is in ${newFile} now.`;
  expect(notes).toEqual([
    {
      code: "MOVED",
      path: "src/App.tsx",
      message: `${place} The import in src/App.tsx is different.`,
    },
    {
      code: "MOVED",
      path: "src/pages/home.tsx",
      message: `${place} Check "../components/ui/button" in src/pages/home.tsx by hand.`,
    },
  ]);
  expect(project.read("src/App.tsx"))
    .toBe(`import { Button } from "./components/ui/button";
import { ButtonGroup } from "./components/ui/button-group";
`);
  expect(write.map(({ path }) => path)).not.toContain("src/other.tsx");
  expect(project.readConfig().files).toContain("components/button-group.tsx");
  expect(project.read(newFile)).toContain("function ButtonGroup");
});

test("an agent changes the imports itself", async () => {
  await using _context = await startSignedIn({ plus: true });
  using project = createUpdateProject({ version: oldVersion, ids });
  const app = `import { edge } from "./components/ui/edge";
import { ButtonGroup } from "./components/ui/button";
`;
  project.write("src/App.tsx", app);
  const value = getValue(await plan(project, { client: "mcp" }));
  const button = project.getPath("components/button.tsx");
  const group = project.getPath("components/button-group.tsx");
  const edge = project.getPath("components/edge.ts");
  expect(value.notes).toEqual([
    {
      code: "MOVED",
      path: button,
      message: `ButtonGroup from ${button} is in ${group} now.`,
    },
    {
      code: "GONE",
      path: edge,
      message: `edge from ${edge} is gone. Use the classes border and border-current/20.`,
    },
  ]);
  expect(value.latest).toBe(newVersion);
  project.apply(value);
  const files = project.readAll();
  expect(files["src/App.tsx"]).toBe(app);
  expect(files).toHaveProperty([group]);
  expect(files).not.toHaveProperty([edge]);
  const next = getValue(await plan(project, { client: "mcp" }));
  expect(next).toMatchObject({ write: [], remove: [], notes: [] });
});

test("a removed file stays when the project still imports it", async () => {
  await using _context = await startSignedIn();
  using project = createUpdateProject({ version: oldVersion, ids });
  project.write(
    "src/App.tsx",
    `import { edge } from "./components/ui/edge";\n`,
  );
  const value = getValue(await plan(project));
  const edge = project.getPath("components/edge.ts");
  expect(value).toMatchObject({ remove: [], kept: [] });
  expect(value.notes).toEqual([
    {
      code: "GONE",
      path: "src/App.tsx",
      message:
        "src/App.tsx imports edge, which the new version does not have. Use the classes border and border-current/20.",
    },
    {
      code: "GONE",
      path: edge,
      message: `The new version does not have ${edge}. It stays, because src/App.tsx seems to import it.`,
    },
  ]);
  project.apply(value);
  expect(project.readConfig().files).not.toContain("components/edge.ts");
  // From now on, it is a file of the person.
  expect(getValue(await plan(project))).toMatchObject({ write: [], notes: [] });
});

test("a file that needs Ariakit Plus now stays, and gets an update with it", async () => {
  await using context = await startSignedIn();
  const { server } = context;
  const id = "components/button.tsx";
  server.lockedIds = [id, "components/button.styles.ts", "styles/button.css"];
  using project = createUpdateProject({ version: oldVersion, ids: [id] });
  using other = createUpdateProject({ version: newVersion, ids: [id] });
  const path = project.getPath(id);
  project.write(
    "src/App.tsx",
    `import { Button } from "./components/ui/button";`,
  );
  other.write("src/App.tsx", project.read("src/App.tsx"));
  const before = project.readAll();
  const free = getValue(await plan(project));
  const edge = project.getPath("components/edge.ts");
  const lockedPaths = [...server.lockedIds].sort().map(project.getPath);
  // The file that stays still needs one that the new version does not have.
  expect(free.notes).toMatchObject([
    { code: "GONE", path },
    { code: "GONE", path: edge },
    {
      code: "PLUS",
      message: `${lockedPaths.join(", ")} need Ariakit Plus now, so the last free versions stay.`,
    },
  ]);
  expect(free.remove).toEqual([]);
  project.apply(free);
  expect(project.read(path)).toBe(before[path]);
  expect(project.read(path)).not.toBe(other.read(path));
  // The list still has them, so nobody takes them for files of the person.
  expect(project.readConfig()).toMatchObject({ version: newVersion });
  expect(project.readConfig().files).toEqual(
    expect.arrayContaining(server.lockedIds),
  );

  // The same version, but now with Ariakit Plus.
  server.plus = true;
  project.apply(getValue(await plan(project)));
  expect(project.read(path)).toBe(other.read(path));
  expect(getValue(await plan(project))).toMatchObject({ write: [], notes: [] });
});

test("asks once for the version of a file that stayed", async () => {
  await using context = await startSignedIn();
  const { server } = context;
  const id = "components/button.tsx";
  server.lockedIds = [id];
  using project = createUpdateProject({ version: oldVersion, ids: [id] });
  project.apply(getValue(await plan(project)));
  expect(project.readConfig().pinned).toEqual({ [id]: oldVersion });

  server.plus = true;
  // An edited file also needs the earlier versions, and this is one of them.
  const path = project.getPath(id);
  project.write(path, `// Mine.\n${project.read(path)}`);
  const before = getFileRequests(context).length;
  project.apply(getValue(await plan(project)));
  const requests = getFileRequests(context).slice(before);
  const old = requests.filter((url) => url.includes(`version=${oldVersion}`));
  expect(old).toHaveLength(1);
  expect(project.readConfig().pinned).toBeUndefined();
});

test("a removed file with an edit is a conflict", async () => {
  await using _context = await startSignedIn();
  using project = createUpdateProject({ version: oldVersion, ids });
  const path = project.getPath("components/edge.ts");
  const text = project.read(path);
  project.write(path, text.replace("flex border", "grid border"));
  expect(getConflicts(await plan(project))).toEqual([
    {
      path,
      kind: "removed",
      parts: [
        { line: 5, mine: `  class: "grid border border-current/20",`, new: "" },
      ],
    },
  ]);
  const mine = getValue(await plan(project, { mine: ["edge.ts"] }));
  expect(mine).toMatchObject({
    kept: [path],
    remove: [],
    notes: [{ code: "UNUSED", path }],
  });
  const next = getValue(await plan(project, { new: ["edge.ts"] }));
  expect(next).toMatchObject({ kept: [], remove: [{ path }] });
});

test("does not write a file that is not in its place", async () => {
  await using _context = await startSignedIn();
  using project = createUpdateProject({ version: oldVersion, ids });
  const path = project.getPath("styles/ui.css");
  project.remove(path);
  const value = getValue(await plan(project));
  expect(value.notes).toEqual([
    {
      code: "NOT_FOUND",
      path,
      message: `${path} is not there, so it is not updated.`,
    },
  ]);
  expect(value.write.map((file) => file.path)).not.toContain(path);
  project.apply(value);
  expect(project.readConfig().files).toContain("styles/ui.css");
});

test("stops when another file is where a new one must go", async () => {
  await using _context = await startSignedIn();
  using project = createUpdateProject({ version: oldVersion, ids });
  project.write(
    "src/App.tsx",
    `import { ButtonGroup } from "./components/ui/button";\n`,
  );
  const path = project.getPath("components/button-group.tsx");
  project.write(path, "export const mine = 1;\n");
  // An import could mean this one too.
  const hidden = path.replace(".tsx", ".js");
  project.write(hidden, "export const mine = 1;\n");
  expect(await plan(project)).toMatchObject({
    ok: false,
    code: "EXISTS",
    data: { paths: [path] },
  });
  project.remove(path);
  expect(await plan(project)).toMatchObject({
    ok: false,
    code: "EXISTS",
    message: `This file is in the way of a new file of ours: ${hidden}.`,
  });
  project.remove(hidden);
  using other = createUpdateProject({
    version: newVersion,
    ids: ["components/button-group.tsx"],
  });
  project.write(path, other.read(path));
  const value = getValue(await plan(project));
  expect(value.write.map((file) => file.path)).not.toContain(path);
});

test("finds a file that a Git merge brought back", async () => {
  await using context = await startSignedIn();
  using project = createUpdateProject({ version: newVersion, ids });
  using old = createUpdateProject({ version: oldVersion, ids });
  const files = project.readAll();
  const path = project.getPath("components/button.tsx");
  const edge = project.getPath("components/edge.ts");
  const config = project.readConfig();
  // Two branches can each have the version of the other one as an earlier one.
  const versions = [oldVersion, "gone", newVersion];
  const text = JSON.stringify({ ...config, earlier: versions });
  project.write("ariakit.json", text);
  for (const file of [path, edge]) {
    project.write(file, old.read(file));
  }
  const app = `import { ButtonGroup } from "./components/ui/button";\n`;
  project.write("src/App.tsx", app);
  const value = getValue(await plan(project));
  expect(getFileRequests(context)).toHaveLength(3);
  expect(value.notes).toContainEqual({
    code: "EARLIER",
    path,
    message: `${path} looks like our file of the version ${oldVersion}, so the update starts there. If you took out our later changes by hand, this edit is lost, but Git has your text.`,
  });
  project.apply(value);
  expect(project.read(path)).toBe(files[path]);
  expect(project.read("src/App.tsx")).toBe(
    app.replace("button", "button-group"),
  );

  // All of our files are new, but the code of the person is not.
  project.write("src/App.tsx", app);
  project.apply(getValue(await plan(project)));
  expect(project.read("src/App.tsx")).toBe(
    app.replace("button", "button-group"),
  );

  // Without such a file, nobody asks for the earlier versions. An import of a
  // file of the person says nothing.
  project.write("src/own.ts", `export * from "./other";\n`);
  project.write("src/page.tsx", `import { other } from "./own";\n`);
  context.server.requests.length = 0;
  getValue(await plan(project));
  expect(getFileRequests(context)).toHaveLength(1);

  // The server has a limit for each minute, so only the last ones count.
  const earlier = Array.from({ length: 12 }, (_, index) => `gone-${index}`);
  const newConfig = { ...config, earlier: [...earlier, oldVersion] };
  project.write("ariakit.json", JSON.stringify(newConfig));
  project.write(path, old.read(path));
  context.server.requests.length = 0;
  const { notes } = getValue(await plan(project));
  expect(notes).toContainEqual(expect.objectContaining({ code: "EARLIER" }));
  expect(getFileRequests(context)).toHaveLength(11);
});

test("the older version and all files solve a Git conflict of ariakit.json", async () => {
  await using _context = await startSignedIn();
  const base: CreateUpdateProjectParams = { version: oldVersion, ids: fewIds };
  using start = createUpdateProject(base);
  // One branch only updates. The other one only adds two components.
  using project = createUpdateProject({ ...base, version: newVersion });
  using added = createUpdateProject({ ...base, ids });
  const startFiles = start.readAll();
  // Without a conflict, Git takes each file from the branch that changed it.
  for (const [path, text] of Object.entries(added.readAll())) {
    if (startFiles[path] === text) continue;
    project.write(path, text);
  }
  const config = added.readConfig();
  const files = [...new Set([...project.readConfig().files, ...config.files])];
  project.write("ariakit.json", formatConfig({ ...config, files }));

  project.apply(getValue(await plan(project)));
  using other = createUpdateProject({ version: newVersion, ids });
  expect(project.readAll()).toEqual(readNew(other));
});

test("an update keeps the import paths, also in a new file", async () => {
  await using _context = await startSignedIn();
  const params = {
    name: "next",
    ids,
    folders: {
      examples: "components",
      components: "components/ui",
      styles: "components/ui",
      utils: "lib/ui",
    },
    imports: {
      components: "@/components/ui",
      utils: "@/lib/ui",
    },
  } as const;
  using project = createUpdateProject({ ...params, version: oldVersion });
  using other = createUpdateProject({ ...params, version: newVersion });
  const value = getValue(await plan(project));
  expect(value).toMatchObject({ kept: [], conflicts: [] });
  project.apply(value);
  expect(project.readAll()).toEqual(readNew(other));
  expect(project.readConfig().imports).toEqual(params.imports);
  const code = Object.entries(project.readAll())
    .filter(([path]) => /^(?:components|lib)\/.*\.tsx?$/.test(path))
    .map(([, text]) => text)
    .join("\n");
  expect(code).toContain('from "@/components/ui/button";');
  expect(code).not.toMatch(/from "\./);
});

test.each([
  { components: "src/components/ui", start: "@/components/ui" },
  { components: "src/components", start: "@acme/ui/components" },
  { components: "src/ui", start: "#kit" },
  // The end of the import path is not the end of the folder.
  { components: "src/components/ui", start: "@acme/kit/components" },
])(
  "a name that moves keeps the import path $start in the code of the person",
  async ({ components, start }) => {
    await using _context = await startSignedIn();
    using project = createUpdateProject({
      version: oldVersion,
      ids: ["components/button.tsx"],
      folders: {
        examples: "src/examples",
        components,
        styles: components,
        utils: `${components}/utils`,
      },
      imports: { components: start },
    });
    const page = "src/page.tsx";
    project.write(page, `import { ButtonGroup } from "${start}/button";\n`);
    project.apply(getValue(await plan(project)));
    expect(project.read(page)).toBe(
      `import { ButtonGroup } from "${start}/button-group";\n`,
    );
  },
);

test("an update keeps a file that the person imports from a package", async () => {
  await using _context = await startSignedIn();
  const start = "@acme/kit/components";
  using project = createUpdateProject({
    version: oldVersion,
    ids: ["components/button.tsx"],
    imports: { components: start },
  });
  const page = "src/page.tsx";
  project.write(page, `import { edge } from "${start}/edge";\n`);
  const value = getValue(await plan(project));
  expect(value.remove).toEqual([]);
  expect(value.notes).toContainEqual(
    expect.objectContaining({ code: "GONE", path: page }),
  );
});

test.each(['"use client";\n\n', '"use client";\n', "'use client'\n\n"])(
  "a person can correct useClient in ariakit.json, with %j in the files",
  async (line) => {
    await using _context = await startSignedIn();
    using project = createUpdateProject({
      version: oldVersion,
      ids: [...ids, "utils/use-description.ts"],
    });
    const config = project.readConfig();
    expect(config.useClient).toBe(false);
    project.write("ariakit.json", formatConfig({ ...config, useClient: true }));
    const { files } = getVersion(oldVersion).manifest;
    const clientPaths = config.files
      .filter((id) => files[id]?.client)
      .map((id) => project.getPath(id));
    expect(clientPaths).toContain("src/components/ui/utils/use-description.ts");
    const needsLine = (path: string) => clientPaths.includes(path);
    await project.change((text, path) =>
      needsLine(path) ? line + text : text,
    );
    const value = getValue(await plan(project));
    expect(value.conflicts).toEqual([]);
    // Only our own two lines are no edit.
    const isEdit = line !== '"use client";\n\n';
    expect(value.kept).toEqual(isEdit ? clientPaths : []);
    project.apply(value);
    expect(project.readConfig().useClient).toBe(true);
    for (const [path, text] of Object.entries(project.readAll())) {
      if (!path.startsWith("src/components/ui/")) continue;
      const count = text.split("use client").length - 1;
      expect({ path, count }).toEqual({ path, count: needsLine(path) ? 1 : 0 });
    }
    expect(getValue(await plan(project)).write).toEqual([]);
  },
);

test("a person can remove the line of useClient from the files", async () => {
  await using _context = await startSignedIn();
  using project = createUpdateProject({
    version: oldVersion,
    ids,
    name: "next",
  });
  const config = project.readConfig();
  expect(config.useClient).toBe(true);
  project.write("ariakit.json", formatConfig({ ...config, useClient: false }));
  await project.change((text) => text.replace('"use client";\n\n', ""));
  const value = getValue(await plan(project));
  expect(value).toMatchObject({ conflicts: [], kept: [] });
  project.apply(value);
  for (const text of Object.values(project.readAll())) {
    expect(text).not.toContain("use client");
  }
});

test("an update keeps a file that a kept file of ours imports", async () => {
  await using _context = await startSignedIn();
  const start = "@acme/kit/components";
  using project = createUpdateProject({
    version: oldVersion,
    ids: ["components/button.tsx"],
    imports: { components: start },
  });
  const path = project.getPath("components/button.tsx");
  const line = `import { edge } from "${start}/edge";`;
  const text = project.read(path);
  expect(text).toContain(line);
  project.write(path, text.replace(line, `${line} // Mine`));
  const value = getValue(await plan(project, { mine: [path] }));
  expect(value.remove).toEqual([]);
});

test("an update has the import paths when no file shows them", async () => {
  await using _context = await startSignedIn();
  const components = "@/components/ui";
  using project = createUpdateProject({
    version: oldVersion,
    ids: ["components/button.tsx"],
    imports: { components },
  });
  const path = project.getPath("components/button.tsx");
  project.write(path, "export const Button = () => null;\n");
  expect(getConflicts(await plan(project))).toMatchObject([{ path }]);
  project.apply(getValue(await plan(project, { new: [path] })));
  expect(project.read(path)).toContain(`from "${components}/button.styles";`);
});

test("says when only the format differs", async () => {
  await using _context = await startSignedIn();
  using project = createUpdateProject({ version: oldVersion, ids });
  await project.change((text) => text.replaceAll(";\n", "\n"));
  const result = await plan(project);
  const paths = getConflicts(result).map(({ path }) => path);
  expect(paths).toContain(project.getPath("components/button.tsx"));
  if (result.ok || result.code !== "CONFLICT") throw new Error("No conflict");
  const notes = result.data.notes.filter(({ code }) => code === "FORMAT");
  expect(new Set(notes.map(({ path }) => path))).toEqual(new Set(paths));
  const value = getValue(await plan(project, { new: paths }));
  expect(value.kept).not.toContain(project.getPath("components/button.tsx"));
  expect(value.notes.map(({ code }) => code)).not.toContain("FORMAT");
});

test("raises old packages, and stops for old Tailwind CSS", async () => {
  await using _context = await startSignedIn({ plus: true });
  using project = createUpdateProject({ version: oldVersion, ids });
  const packageJson = JSON.parse(project.read("package.json"));
  Object.assign(packageJson.dependencies, {
    "@ariakit/react": "0.4.44",
    clava: "^0.7.5",
  });
  project.write("package.json", JSON.stringify(packageJson));
  expect(getValue(await plan(project))).toMatchObject({
    packages: {
      missing: { "@ariakit/tailwind": "^0.3.0" },
      tooOld: { "@ariakit/react": "^0.4.45" },
    },
    install: {
      manager: "npm",
      commands: [
        `npm install "@ariakit/react@^0.4.45" "@ariakit/tailwind@^0.3.0"`,
      ],
    },
  });
  const highlight = "utils/highlight.server.ts";
  using other = createUpdateProject({ version: oldVersion, ids: [highlight] });
  expect(getValue(await plan(other)).packages.missing).toMatchObject({
    "@types/hast": expect.any(String),
    "hast-util-to-html": expect.any(String),
  });

  // Nobody needs the packages of a file that the person deleted.
  other.remove(other.getPath(highlight));
  expect(getValue(await plan(other)).packages.missing).toEqual({});

  packageJson.devDependencies.tailwindcss = "~4.2.0";
  project.write("package.json", JSON.stringify(packageJson));
  expect(await plan(project)).toMatchObject({
    ok: false,
    code: "PACKAGES",
    message:
      "This project has a package that is too old. Our files need tailwindcss >=4.3.3.",
    data: { packages: { tooOld: { tailwindcss: ">=4.3.3" } } },
  });
  // An agent knows which packages the project has.
  expect(getValue(await plan(project, { client: "mcp" }))).toMatchObject({
    needs: { tailwindcss: ">=4.3.3", "@ariakit/react": "^0.4.45" },
    packages: { missing: {}, tooOld: {} },
    install: null,
  });
});

test("another package can bring React and Tailwind CSS", async () => {
  await using _context = await startSignedIn();
  using project = createUpdateProject({ version: oldVersion, ids });
  // As in an app of a monorepo. The MCP server adds files there too.
  project.write(
    "src/index.css",
    project
      .read("src/index.css")
      .replace(/@import "tailwindcss".*/, '@import "@acme/ui/globals.css";'),
  );
  const dependencies = { clava: "^0.7.5" };
  // This app is at the root, and its own packages have the rest.
  const workspaces = ["packages/*"];
  project.write("package.json", JSON.stringify({ workspaces, dependencies }));
  const value = getValue(await plan(project));
  expect(value).toMatchObject({
    to: newVersion,
    needs: { react: ">=19", tailwindcss: ">=4.3.3" },
    notes: [],
  });
  expect(value.write.length).toBeGreaterThan(1);
  // The person did not install these two here, so we do not either.
  const missing = Object.keys(value.packages.missing);
  expect(missing).toEqual(["@ariakit/react", "@ariakit/tailwind"]);
  expect(value.packages.tooOld).toEqual({});
  const commands = value.install?.commands.join();
  expect(commands).toContain("@ariakit/react@");
  expect(commands).not.toMatch(/ "(?:react|tailwindcss)@/);
});

test("a stopped update is no error", async () => {
  await using context = await startSignedIn();
  using project = createUpdateProject({ version: oldVersion, ids });
  context.server.heldPath = "/api/cli/v1/files";
  const controller = new AbortController();
  const result = plan(project, { signal: controller.signal });
  await expect.poll(() => getFileRequests(context)).toHaveLength(1);
  const reason = new Error("The person pressed Ctrl+C");
  controller.abort(reason);
  await expect(result).rejects.toBe(reason);
});

test("an update stops while a formatter runs", async () => {
  await using _context = await startSignedIn();
  using project = createUpdateProject({ version: oldVersion, ids });
  // A formatter that does not end before the test stops it.
  addFakePrettier(
    project,
    `() => { require("node:fs").writeFileSync("started", ""); for (;;); }`,
  );
  const path = project.getPath("components/dialog.tsx");
  project.write(path, `// mine\n${project.read(path)}`);

  const controller = new AbortController();
  const result = plan(project, { signal: controller.signal });
  await expect
    .poll(() => existsSync(join(project.path, "started")), { timeout: 10_000 })
    .toBe(true);
  const reason = new Error("The person pressed Ctrl+C");
  controller.abort(reason);
  await expect(result).rejects.toBe(reason);
}, 20_000);

test("a request that fails stops the formatters", async () => {
  await using context = await startSignedIn();
  using project = createUpdateProject({ version: newVersion, ids });
  addFakePrettier(
    project,
    `(text, { filepath }) => {
      if (!filepath.includes("separator.tsx")) return text;
      require("node:fs").writeFileSync("started", String(process.pid));
      for (;;);
    }`,
  );
  const config = { ...project.readConfig(), earlier: [oldVersion] };
  project.write("ariakit.json", JSON.stringify(config));
  // The formatter ends for the first file, and not for the second one.
  for (const id of ids) {
    const path = project.getPath(id);
    project.write(path, `// mine\n${project.read(path)}`);
  }

  const started = join(project.path, "started");
  const hasRequest = () => getFileRequests(context).length > 1;
  Object.defineProperties(context.server, {
    // The request for the earlier version fails while the formatter runs.
    heldPath: {
      get: () =>
        hasRequest() && !existsSync(started) ? "/api/cli/v1/files" : null,
    },
    error: { get: () => (hasRequest() ? "LIMIT" : null) },
  });
  expect(await plan(project)).toMatchObject({ ok: false, code: "LIMIT" });
  const isRunning = () => {
    try {
      return process.kill(Number(project.read("started")), 0);
    } catch {
      return false;
    }
  };
  await expect.poll(isRunning).toBe(false);
}, 20_000);

test.each([
  ["clava", "wrong"],
  // The range is right, but the name is not safe in a command.
  ["a & b", "^1.0.0"],
])("a wrong package is a mistake of the server: %s@%s", async (name, range) => {
  await using _context = await startSignedIn();
  using project = createUpdateProject({ version: oldVersion, ids });
  // The range is read only for a package that the project has.
  const packageJson = JSON.parse(project.read("package.json"));
  packageJson.dependencies.clava = "^0.7.0";
  project.write("package.json", JSON.stringify(packageJson));
  const { fetch } = globalThis;
  using _spy = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (url, init) => {
      const response = await fetch(url, init);
      const answer = await response.json();
      const { manifest } = answer;
      manifest.packages[name] = range;
      manifest.files["components/dialog.tsx"].packages = [name];
      return Response.json(answer, response);
    });
  expect(await plan(project)).toEqual({
    ok: false,
    code: "SERVER",
    message: `The server sent a wrong package: ${name}@${range}.`,
  });
});

test("returns the errors of the project and of the server", async () => {
  await using context = await startSignedIn({ plus: true });
  context.server.notice = TEST_NOTICE;
  using project = createUpdateProject({ version: newVersion, ids });
  // An old plan never moves a project back.
  expect(await plan(project, { version: oldVersion })).toMatchObject({
    ok: false,
    code: "REQUEST",
  });
  expect(
    await planUpdate({ client: "mcp", project: project.path }),
  ).toMatchObject({ ok: true, notice: TEST_NOTICE });

  const config = { ...project.readConfig(), earlier: [oldVersion] };
  project.write("ariakit.json", JSON.stringify(config));
  const path = project.getPath("components/button.tsx");
  project.write(path, `/* mine */\n${project.read(path)}`);
  context.server.requests.length = 0;
  Object.defineProperty(context.server, "error", {
    // The first files come, and the ones of the earlier version do not.
    get: () => (getFileRequests(context).length > 1 ? "LIMIT" : null),
  });
  expect(await plan(project)).toMatchObject({ ok: false, code: "LIMIT" });
  Object.defineProperty(context.server, "error", { value: null });

  const packageJson = project.read("package.json");
  const oldPackageJson = packageJson.replace(/"react": ".+?"/, '"react": "18"');
  project.write("package.json", oldPackageJson);
  expect(await plan(project)).toMatchObject({ ok: false, code: "REQUIREMENT" });
  project.write("package.json", packageJson);

  project.remove("ariakit.json");
  expect(await plan(project)).toMatchObject({ ok: false, code: "CONFIG" });
});

test.skipIf(process.platform === "win32")(
  "names a file that it cannot read",
  async () => {
    await using _context = await startSignedIn();
    using project = createUpdateProject({ version: oldVersion, ids });
    // A link to itself.
    const link = join(project.path, "src/link.ts");
    symlinkSync(link, link);
    expect(await plan(project)).toEqual({
      ok: false,
      code: "WRITE",
      message: `Cannot read or write ${link} (ELOOP).`,
    });
  },
);
